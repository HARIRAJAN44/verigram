from django.urls import path
from . import views

urlpatterns = [
    # Auth
    path('auth/register/', views.register_view, name='register'),
    path('auth/verify-otp/', views.verify_otp_view, name='verify-otp'),
    path('auth/resend-otp/', views.resend_otp_view, name='resend-otp'),
    path('auth/login/', views.login_view, name='login'),
    path('auth/me/', views.me_view, name='me'),

    # Users & Follow
    path('users/', views.users_list_view, name='users-list'),
    path('users/<str:username>/', views.user_detail_view, name='user-detail'),
    path('users/<str:username>/follow/', views.toggle_follow_view, name='toggle-follow'),

    # Posts, Likes, Comments
    path('posts/', views.posts_list_create_view, name='posts-list-create'),
    path('posts/<int:post_id>/', views.post_detail_view, name='post-detail'),
    path('posts/<int:post_id>/like/', views.toggle_like_view, name='toggle-like'),
    path('posts/<int:post_id>/comments/', views.add_comment_view, name='add-comment'),
    path('posts/<int:post_id>/reverify/', views.reverify_post_view, name='reverify-post'),
    path('comments/<int:comment_id>/', views.delete_comment_view, name='delete-comment'),

    # DeepGuard Integration
    path('deepguard/config/', views.deepguard_config_view, name='deepguard-config'),
    path('deepguard/test/', views.deepguard_test_view, name='deepguard-test'),
    path('deepguard/rescan-unverified/', views.deepguard_rescan_view, name='deepguard-rescan'),
]

