from django.contrib import admin
from .models import Comment, DeepGuardConfig, Follow, Like, Post, UserProfile

admin.site.register(UserProfile)
admin.site.register(Follow)
admin.site.register(DeepGuardConfig)
admin.site.register(Post)
admin.site.register(Like)
admin.site.register(Comment)
