from rest_framework import viewsets, permissions
from rest_framework.exceptions import ValidationError
from .models import ChildProfile
from .serializers import ChildProfileSerializer
from .permissions import ParentalProtectedPermission

MAX_PROFILES_PER_PARENT = 6


class ChildProfileViewSet(viewsets.ModelViewSet):
    serializer_class = ChildProfileSerializer
    permission_classes = [ParentalProtectedPermission]
    pagination_class = None

    def get_queryset(self):
        user = self.request.user
        if user and user.is_authenticated:
            return ChildProfile.objects.filter(parent=user, is_active=True)
        # Unauthenticated / guest requests should never be exposed to other users' profiles
        return ChildProfile.objects.none()

    def perform_create(self, serializer):
        if ChildProfile.objects.filter(parent=self.request.user, is_active=True).count() >= MAX_PROFILES_PER_PARENT:
            raise ValidationError({'error': f'At most {MAX_PROFILES_PER_PARENT} child profiles are allowed per parent account.'})
        serializer.save(parent=self.request.user)
