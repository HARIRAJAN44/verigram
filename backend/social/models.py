from django.contrib.auth.models import User
from django.db import models


AVATAR_COLORS = [
    '#6366f1', '#ec4899', '#14b8a6', '#f59e0b',
    '#8b5cf6', '#06b6d4', '#ef4444', '#10b981',
]


class UserProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    bio = models.CharField(max_length=280, blank=True, default='')
    avatar_color = models.CharField(max_length=16, default='#6366f1')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'@{self.user.username}'


class Follow(models.Model):
    follower = models.ForeignKey(User, on_delete=models.CASCADE, related_name='following_set')
    following = models.ForeignKey(User, on_delete=models.CASCADE, related_name='followers_set')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('follower', 'following')

    def __str__(self):
        return f'{self.follower.username} -> {self.following.username}'


class DeepGuardConfig(models.Model):
    """Stores the platform-wide DeepGuard API integration settings."""

    api_url = models.URLField(max_length=255, default='http://localhost:8000')
    api_key = models.CharField(max_length=255, blank=True, default='')
    is_enabled = models.BooleanField(default=True)
    updated_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name='deepguard_updates'
    )
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        from django.conf import settings
        obj, _ = cls.objects.get_or_create(
            pk=1,
            defaults={
                'api_url': getattr(settings, 'DEEPGUARD_DEFAULT_URL', 'http://localhost:8000'),
                'api_key': getattr(settings, 'DEEPGUARD_DEFAULT_API_KEY', ''),
                'is_enabled': True,
            },
        )
        return obj

    def masked_key(self):
        if not self.api_key:
            return ''
        if len(self.api_key) <= 10:
            return '*' * len(self.api_key)
        return f'{self.api_key[:6]}••••••••{self.api_key[-4:]}'

    def __str__(self):
        return f'DeepGuardConfig({self.api_url}, enabled={self.is_enabled})'


class Post(models.Model):
    VERIFICATION_CHOICES = [
        ('ai_generated', 'AI-Generated'),
        ('manipulated', 'Manipulated'),
        ('suspicious', 'Suspicious'),
        ('authentic', 'Verified Authentic'),
        ('inconclusive', 'Inconclusive'),
        ('unverified', 'Unverified'),
        ('error', 'Verification Error'),
    ]

    author = models.ForeignKey(User, on_delete=models.CASCADE, related_name='posts')
    image = models.ImageField(upload_to='posts/%Y/%m/')
    caption = models.TextField(max_length=1000, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    # DeepGuard Verification Fields (publicly visible to everyone)
    verification_status = models.CharField(
        max_length=32, choices=VERIFICATION_CHOICES, default='unverified'
    )
    is_ai_flagged = models.BooleanField(default=False)
    ai_assessment = models.CharField(max_length=64, blank=True, default='')
    ai_confidence = models.FloatField(default=0.0)
    ai_explanation = models.TextField(blank=True, default='')
    ai_reasons = models.JSONField(default=list, blank=True)
    deepguard_stages = models.JSONField(default=dict, blank=True)
    deepguard_request_id = models.CharField(max_length=128, blank=True, default='')
    deepguard_processing_ms = models.IntegerField(default=0)
    verified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'Post #{self.pk} by {self.author.username} [{self.verification_status}]'


class Like(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='likes')
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='likes')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'post')


class Comment(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='comments')
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='comments')
    text = models.TextField(max_length=500)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']


class EmailOTP(models.Model):
    """Stores pending registration + hashed 6-digit email OTP."""

    email = models.EmailField(unique=True)
    username = models.CharField(max_length=150)
    password_hash = models.CharField(max_length=255)
    bio = models.CharField(max_length=280, blank=True, default='')
    otp_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField()
    attempts = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'EmailOTP({self.email}, expires={self.expires_at})'
