from django.contrib.auth.models import User
from rest_framework import serializers

from .models import AVATAR_COLORS, Comment, DeepGuardConfig, Follow, Post, UserProfile


def get_or_create_profile(user: User) -> UserProfile:
    profile, _ = UserProfile.objects.get_or_create(
        user=user,
        defaults={'avatar_color': AVATAR_COLORS[user.id % len(AVATAR_COLORS)]},
    )
    return profile


class UserSummarySerializer(serializers.ModelSerializer):
    bio = serializers.SerializerMethodField()
    avatar_color = serializers.SerializerMethodField()
    followers_count = serializers.SerializerMethodField()
    following_count = serializers.SerializerMethodField()
    posts_count = serializers.SerializerMethodField()
    is_following = serializers.SerializerMethodField()
    is_admin = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'bio',
            'avatar_color',
            'followers_count',
            'following_count',
            'posts_count',
            'is_following',
            'is_admin',
        ]

    def get_bio(self, obj):
        return get_or_create_profile(obj).bio

    def get_avatar_color(self, obj):
        return get_or_create_profile(obj).avatar_color

    def get_followers_count(self, obj):
        return obj.followers_set.count()

    def get_following_count(self, obj):
        return obj.following_set.count()

    def get_posts_count(self, obj):
        return obj.posts.count()

    def get_is_following(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated or request.user == obj:
            return False
        return Follow.objects.filter(follower=request.user, following=obj).exists()

    def get_is_admin(self, obj):
        return bool(obj.is_staff or obj.is_superuser)


class CommentSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    avatar_color = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = ['id', 'user', 'username', 'avatar_color', 'text', 'created_at']
        read_only_fields = ['id', 'user', 'username', 'avatar_color', 'created_at']

    def get_avatar_color(self, obj):
        return get_or_create_profile(obj.user).avatar_color


class PostSerializer(serializers.ModelSerializer):
    author = UserSummarySerializer(read_only=True)
    image_url = serializers.SerializerMethodField()
    likes_count = serializers.SerializerMethodField()
    comments_count = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()
    comments = CommentSerializer(many=True, read_only=True)

    class Meta:
        model = Post
        fields = [
            'id',
            'author',
            'image',
            'image_url',
            'caption',
            'created_at',
            'verification_status',
            'is_ai_flagged',
            'ai_assessment',
            'ai_confidence',
            'ai_explanation',
            'ai_reasons',
            'deepguard_stages',
            'deepguard_request_id',
            'deepguard_processing_ms',
            'verified_at',
            'likes_count',
            'comments_count',
            'is_liked',
            'comments',
        ]
        read_only_fields = [
            'id',
            'author',
            'created_at',
            'verification_status',
            'is_ai_flagged',
            'ai_assessment',
            'ai_confidence',
            'ai_explanation',
            'ai_reasons',
            'deepguard_stages',
            'deepguard_request_id',
            'deepguard_processing_ms',
            'verified_at',
        ]

    def get_image_url(self, obj):
        if not obj.image:
            return ''
        return obj.image.url

    def get_likes_count(self, obj):
        return obj.likes.count()

    def get_comments_count(self, obj):
        return obj.comments.count()

    def get_is_liked(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return obj.likes.filter(user=request.user).exists()


class DeepGuardConfigSerializer(serializers.ModelSerializer):
    masked_api_key = serializers.SerializerMethodField()
    has_api_key = serializers.SerializerMethodField()
    updated_by_username = serializers.SerializerMethodField()

    class Meta:
        model = DeepGuardConfig
        fields = [
            'api_url',
            'masked_api_key',
            'has_api_key',
            'is_enabled',
            'updated_by_username',
            'updated_at',
        ]

    def get_masked_api_key(self, obj):
        return obj.masked_key()

    def get_has_api_key(self, obj):
        return bool(obj.api_key.strip())

    def get_updated_by_username(self, obj):
        return obj.updated_by.username if obj.updated_by else None

