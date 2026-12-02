from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from .deepguard_client import (
    apply_verification_to_post,
    test_deepguard_connection,
    verify_image_with_deepguard,
)
from .models import AVATAR_COLORS, Comment, DeepGuardConfig, EmailOTP, Follow, Like, Post, UserProfile
from .otp_service import create_and_send_otp, resend_existing_otp, verify_registration_otp
from .serializers import (
    CommentSerializer,
    DeepGuardConfigSerializer,
    PostSerializer,
    UserSummarySerializer,
    get_or_create_profile,
)


def _is_admin(user) -> bool:
    return bool(user and user.is_authenticated and (user.is_staff or user.is_superuser))


def _ensure_default_admin():
    admin_user = User.objects.filter(email__iexact='admin@gmail.com').first()
    if not admin_user:
        admin_user = User.objects.filter(username__iexact='admin').first()
    if not admin_user:
        admin_user = User.objects.create_superuser(
            username='admin',
            email='admin@gmail.com',
            password='admin123',
        )
        color = AVATAR_COLORS[admin_user.id % len(AVATAR_COLORS)]
        UserProfile.objects.get_or_create(
            user=admin_user,
            defaults={'bio': 'VeriGram Administrator', 'avatar_color': color},
        )
    else:
        changed = False
        if not admin_user.is_staff or not admin_user.is_superuser:
            admin_user.is_staff = True
            admin_user.is_superuser = True
            changed = True
        if admin_user.email.lower() != 'admin@gmail.com':
            admin_user.email = 'admin@gmail.com'
            changed = True
        if changed:
            admin_user.save()
    return admin_user


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def register_view(request):
    username = (request.data.get('username') or '').strip()
    password = request.data.get('password') or ''
    email = (request.data.get('email') or '').strip().lower()
    bio = (request.data.get('bio') or '').strip()

    if not username or not password or not email:
        return Response(
            {'detail': 'Username, email, and password are required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if len(password) < 4:
        return Response(
            {'detail': 'Password must be at least 4 characters.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if username.lower() == 'admin' or email == 'admin@gmail.com':
        return Response(
            {'detail': 'This username or email is reserved.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if User.objects.filter(username__iexact=username).exists():
        return Response(
            {'detail': 'Username is already taken.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if User.objects.filter(email__iexact=email).exists():
        return Response(
            {'detail': 'Email is already registered.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        create_and_send_otp(email=email, username=username, raw_password=password, bio=bio)
    except Exception as exc:
        return Response(
            {'detail': f'Failed to send verification OTP email: {exc}'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    return Response(
        {
            'otp_required': True,
            'email': email,
            'message': f'A 6-digit verification code has been sent to {email}.',
        },
        status=status.HTTP_200_OK,
    )


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def verify_otp_view(request):
    email = (request.data.get('email') or '').strip().lower()
    otp_code = (request.data.get('otp') or '').strip()

    if not email or not otp_code:
        return Response(
            {'detail': 'Email and OTP code are required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    record, error_msg = verify_registration_otp(email, otp_code)
    if not record:
        return Response({'detail': error_msg}, status=status.HTTP_400_BAD_REQUEST)

    if User.objects.filter(username__iexact=record.username).exists():
        record.delete()
        return Response({'detail': 'Username is already taken.'}, status=status.HTTP_400_BAD_REQUEST)
    if User.objects.filter(email__iexact=record.email).exists():
        record.delete()
        return Response({'detail': 'Email is already registered.'}, status=status.HTTP_400_BAD_REQUEST)

    user = User(username=record.username, email=record.email, password=record.password_hash)
    user.save()
    color = AVATAR_COLORS[user.id % len(AVATAR_COLORS)]
    UserProfile.objects.create(user=user, bio=record.bio, avatar_color=color)
    record.delete()
    token, _ = Token.objects.get_or_create(user=user)

    return Response(
        {
            'token': token.key,
            'user': UserSummarySerializer(user, context={'request': request}).data,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def resend_otp_view(request):
    email = (request.data.get('email') or '').strip().lower()
    if not email:
        return Response({'detail': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        ok, message = resend_existing_otp(email)
    except Exception as exc:
        return Response(
            {'detail': f'Failed to resend OTP email: {exc}'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
    if not ok:
        return Response({'detail': message}, status=status.HTTP_400_BAD_REQUEST)
    return Response({'message': message}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def login_view(request):
    identifier = (request.data.get('email') or request.data.get('username') or '').strip()
    password = request.data.get('password') or ''

    if identifier.lower() == 'admin@gmail.com' and password == 'admin123':
        _ensure_default_admin()

    lookup_username = identifier
    if '@' in identifier:
        matched = User.objects.filter(email__iexact=identifier).first()
        if matched:
            lookup_username = matched.username

    user = authenticate(username=lookup_username, password=password)
    if not user:
        return Response(
            {'detail': 'Invalid email/username or password.'},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    get_or_create_profile(user)
    token, _ = Token.objects.get_or_create(user=user)
    return Response(
        {
            'token': token.key,
            'user': UserSummarySerializer(user, context={'request': request}).data,
        }
    )


@api_view(['GET', 'PATCH'])
@permission_classes([permissions.IsAuthenticated])
def me_view(request):
    profile = get_or_create_profile(request.user)
    if request.method == 'PATCH':
        bio = request.data.get('bio')
        if bio is not None:
            profile.bio = str(bio)[:280]
            profile.save(update_fields=['bio'])
    return Response(UserSummarySerializer(request.user, context={'request': request}).data)


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def users_list_view(request):
    query = (request.query_params.get('q') or '').strip()
    qs = User.objects.all().order_by('-date_joined')
    if query:
        qs = qs.filter(Q(username__icontains=query))
    return Response(UserSummarySerializer(qs[:30], many=True, context={'request': request}).data)


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def user_detail_view(request, username):
    user = get_object_or_404(User, username=username)
    posts = Post.objects.filter(author=user).select_related('author').prefetch_related('comments', 'likes')
    return Response(
        {
            'user': UserSummarySerializer(user, context={'request': request}).data,
            'posts': PostSerializer(posts, many=True, context={'request': request}).data,
        }
    )


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def toggle_follow_view(request, username):
    target = get_object_or_404(User, username=username)
    if target == request.user:
        return Response({'detail': 'You cannot follow yourself.'}, status=status.HTTP_400_BAD_REQUEST)

    follow, created = Follow.objects.get_or_create(follower=request.user, following=target)
    if not created:
        follow.delete()
        is_following = False
    else:
        is_following = True

    return Response(
        {
            'is_following': is_following,
            'followers_count': target.followers_set.count(),
        }
    )


@api_view(['GET', 'POST'])
@permission_classes([permissions.IsAuthenticatedOrReadOnly])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def posts_list_create_view(request):
    if request.method == 'GET':
        qs = Post.objects.select_related('author').prefetch_related('comments__user', 'likes')
        feed_mode = request.query_params.get('feed')
        verdict_filter = request.query_params.get('filter')

        if feed_mode == 'following' and request.user.is_authenticated:
            following_ids = Follow.objects.filter(follower=request.user).values_list('following_id', flat=True)
            qs = qs.filter(Q(author_id__in=following_ids) | Q(author=request.user))

        if verdict_filter == 'ai_flagged':
            qs = qs.filter(is_ai_flagged=True)
        elif verdict_filter == 'authentic':
            qs = qs.filter(verification_status='authentic')

        return Response(PostSerializer(qs, many=True, context={'request': request}).data)

    # POST: create a new post and verify image with DeepGuard
    image = request.FILES.get('image')
    if not image:
        return Response({'detail': 'An image file is required.'}, status=status.HTTP_400_BAD_REQUEST)

    caption = (request.data.get('caption') or '').strip()
    post = Post.objects.create(author=request.user, image=image, caption=caption)

    verification = verify_image_with_deepguard(post.image.path, filename=image.name)
    apply_verification_to_post(post, verification)

    return Response(
        PostSerializer(post, context={'request': request}).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['GET', 'DELETE'])
@permission_classes([permissions.IsAuthenticatedOrReadOnly])
def post_detail_view(request, post_id):
    post = get_object_or_404(Post, pk=post_id)
    if request.method == 'GET':
        return Response(PostSerializer(post, context={'request': request}).data)

    if post.author != request.user:
        return Response({'detail': 'Not allowed.'}, status=status.HTTP_403_FORBIDDEN)
    post.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def toggle_like_view(request, post_id):
    post = get_object_or_404(Post, pk=post_id)
    like, created = Like.objects.get_or_create(user=request.user, post=post)
    if not created:
        like.delete()
        is_liked = False
    else:
        is_liked = True

    return Response({'is_liked': is_liked, 'likes_count': post.likes.count()})


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def add_comment_view(request, post_id):
    post = get_object_or_404(Post, pk=post_id)
    text = (request.data.get('text') or '').strip()
    if not text:
        return Response({'detail': 'Comment text cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)

    comment = Comment.objects.create(user=request.user, post=post, text=text)
    return Response(CommentSerializer(comment).data, status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([permissions.IsAuthenticated])
def delete_comment_view(request, comment_id):
    comment = get_object_or_404(Comment, pk=comment_id)
    if comment.user != request.user and comment.post.author != request.user:
        return Response({'detail': 'Not allowed.'}, status=status.HTTP_403_FORBIDDEN)
    comment.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def reverify_post_view(request, post_id):
    if not _is_admin(request.user):
        return Response({'detail': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)
    post = get_object_or_404(Post, pk=post_id)
    verification = verify_image_with_deepguard(post.image.path)
    apply_verification_to_post(post, verification)
    return Response(PostSerializer(post, context={'request': request}).data)


@api_view(['GET', 'PUT'])
@permission_classes([permissions.IsAuthenticated])
def deepguard_config_view(request):
    if not _is_admin(request.user):
        return Response({'detail': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)

    config = DeepGuardConfig.get_solo()

    if request.method == 'GET':
        stats = {
            'total_posts': Post.objects.count(),
            'ai_flagged_posts': Post.objects.filter(is_ai_flagged=True).count(),
            'authentic_posts': Post.objects.filter(verification_status='authentic').count(),
            'unverified_posts': Post.objects.filter(
                verification_status__in=['unverified', 'error']
            ).count(),
        }
        return Response(
            {
                'config': DeepGuardConfigSerializer(config).data,
                'stats': stats,
            }
        )

    # PUT: update API key / URL / enabled flag
    api_url = (request.data.get('api_url') or config.api_url).strip()
    api_key = request.data.get('api_key')
    is_enabled = request.data.get('is_enabled')

    config.api_url = api_url or 'http://localhost:8000'
    if api_key is not None:
        config.api_key = str(api_key).strip()
    if is_enabled is not None:
        config.is_enabled = bool(is_enabled)
    config.updated_by = request.user
    config.save()

    return Response(
        {
            'config': DeepGuardConfigSerializer(config).data,
            'message': 'DeepGuard integration settings saved.',
        }
    )


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def deepguard_test_view(request):
    if not _is_admin(request.user):
        return Response({'detail': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)
    config = DeepGuardConfig.get_solo()
    api_url = (request.data.get('api_url') or config.api_url).strip()
    api_key = (request.data.get('api_key') or config.api_key).strip()
    result = test_deepguard_connection(api_url, api_key)
    return Response(result)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def deepguard_rescan_view(request):
    if not _is_admin(request.user):
        return Response({'detail': 'Admin access required.'}, status=status.HTTP_403_FORBIDDEN)
    posts = Post.objects.filter(verification_status__in=['unverified', 'error'])
    scanned = 0
    flagged = 0
    for post in posts:
        if post.image:
            result = verify_image_with_deepguard(post.image.path)
            apply_verification_to_post(post, result)
            scanned += 1
            if result.get('is_ai_flagged'):
                flagged += 1
    return Response({'scanned': scanned, 'flagged': flagged})
