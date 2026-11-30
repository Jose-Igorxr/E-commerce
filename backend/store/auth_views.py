from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.db import transaction
from rest_framework import generics, permissions, serializers, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import UserProfile
from .permissions import (
    CUSTOMER_GROUP_NAME,
    SELLER_GROUP_NAME,
    user_is_seller_or_admin,
)

User = get_user_model()


class UserProfileSerializer(serializers.ModelSerializer):
    groups = serializers.SlugRelatedField(
        many=True, read_only=True, slug_field='name'
    )
    is_seller = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    avatar = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    phone = serializers.SerializerMethodField()
    bio = serializers.SerializerMethodField()
    cep = serializers.SerializerMethodField()
    address = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'first_name',
            'last_name',
            'is_staff',
            'is_superuser',
            'groups',
            'is_seller',
            'role',
            'avatar',
            'avatar_url',
            'phone',
            'bio',
            'cep',
            'address',
            'date_joined',
        ]

    def _get_profile(self, obj) -> UserProfile:
        profile, _ = UserProfile.objects.get_or_create(user=obj)
        return profile

    def get_is_seller(self, obj) -> bool:
        return user_is_seller_or_admin(obj)

    def get_role(self, obj) -> str:
        return 'seller' if user_is_seller_or_admin(obj) else 'customer'

    def get_avatar(self, obj) -> str | None:
        profile = self._get_profile(obj)
        if profile.avatar:
            return profile.avatar.url
        if profile.avatar_url:
            return profile.avatar_url
        return None

    def get_avatar_url(self, obj) -> str:
        profile = self._get_profile(obj)
        return profile.avatar_url or ''

    def get_phone(self, obj) -> str:
        return self._get_profile(obj).phone or ''

    def get_bio(self, obj) -> str:
        return self._get_profile(obj).bio or ''

    def get_cep(self, obj) -> str:
        return self._get_profile(obj).cep or ''

    def get_address(self, obj) -> str:
        return self._get_profile(obj).address or ''


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    email = serializers.EmailField(required=True)

    class Meta:
        model = User
        fields = ['username', 'email', 'first_name', 'last_name', 'password']

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError('Este nome de usuário já está em uso.')
        return value

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('Este e-mail já está cadastrado.')
        return value

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            password=validated_data['password'],
        )
        customer_group, _ = Group.objects.get_or_create(name=CUSTOMER_GROUP_NAME)
        user.groups.add(customer_group)
        UserProfile.objects.get_or_create(user=user)
        return user


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['username'] = user.username
        token['role'] = 'seller' if user_is_seller_or_admin(user) else 'customer'
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data['user'] = UserProfileSerializer(self.user).data
        return data


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'user': UserProfileSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        return Response(UserProfileSerializer(request.user).data)

    @transaction.atomic
    def put(self, request):
        return self._update_profile(request)

    @transaction.atomic
    def patch(self, request):
        return self._update_profile(request)

    def _update_profile(self, request):
        user = request.user
        profile, _ = UserProfile.objects.get_or_create(user=user)
        data = request.data

        # Valida e atualiza username se enviado
        if 'username' in data:
            new_username = str(data.get('username', '')).strip()
            if not new_username:
                return Response(
                    {'detail': 'O nome de usuário não pode ficar em branco.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if (
                User.objects.filter(username__iexact=new_username)
                .exclude(pk=user.pk)
                .exists()
            ):
                return Response(
                    {'detail': 'Este nome de usuário já está em uso por outra conta.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.username = new_username

        # Valida e atualiza e-mail se enviado
        if 'email' in data:
            new_email = str(data.get('email', '')).strip()
            if not new_email:
                return Response(
                    {'detail': 'O e-mail não pode ficar em branco.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if (
                User.objects.filter(email__iexact=new_email)
                .exclude(pk=user.pk)
                .exists()
            ):
                return Response(
                    {'detail': 'Este e-mail já está cadastrado em outra conta.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.email = new_email

        if 'first_name' in data:
            user.first_name = str(data.get('first_name', '')).strip()
        if 'last_name' in data:
            user.last_name = str(data.get('last_name', '')).strip()

        new_password = str(data.get('new_password', '')).strip()
        if new_password:
            if len(new_password) < 6:
                return Response(
                    {'detail': 'A nova senha deve ter pelo menos 6 caracteres.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.set_password(new_password)

        user.save()

        # Campos estendidos do Perfil (UserProfile)
        if 'phone' in data:
            profile.phone = str(data.get('phone', '')).strip()
        if 'bio' in data:
            profile.bio = str(data.get('bio', '')).strip()
        if 'cep' in data:
            profile.cep = str(data.get('cep', '')).strip()
        if 'address' in data:
            profile.address = str(data.get('address', '')).strip()
        if 'avatar_url' in data:
            profile.avatar_url = str(data.get('avatar_url', '')).strip()

        clear_avatar = str(data.get('clear_avatar', '')).lower() in ('true', '1')
        if clear_avatar:
            if profile.avatar:
                profile.avatar.delete(save=False)
                profile.avatar = None

        uploaded_avatar = request.FILES.get('avatar')
        if uploaded_avatar:
            profile.avatar = uploaded_avatar

        profile.save()

        return Response(UserProfileSerializer(user).data)
