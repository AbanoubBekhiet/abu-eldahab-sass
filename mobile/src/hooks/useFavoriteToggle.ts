import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { addFavorite, fetchFavorites, removeFavorite } from '@/api/storefrontApi';
import { extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import type { ProductItem } from '@/types/storefront';

export function useFavoriteToggle(product?: ProductItem | null) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const tenantSlug = useSessionStore((s) => s.tenantSlug);
  const token = useSessionStore((s) => s.token);
  const showToast = useToastStore((s) => s.showToast);

  const favoritesKey = queryKeys.favorites(tenantSlug);

  const favoritesQuery = useQuery({
    queryKey: favoritesKey,
    queryFn: fetchFavorites,
    enabled: Boolean(tenantSlug && token),
    staleTime: 60_000,
  });

  const isFavorite = useMemo(
    () => Boolean(product && favoritesQuery.data?.some((fav) => fav.id === product.id)),
    [favoritesQuery.data, product],
  );

  const mutation = useMutation({
    mutationFn: async (currentlyFav: boolean) => {
      if (!product) return currentlyFav;
      if (currentlyFav) {
        await removeFavorite(product.id);
      } else {
        await addFavorite(product.id);
      }
      return !currentlyFav;
    },
    onMutate: async (currentlyFav: boolean) => {
      if (!product) return { previous: undefined as ProductItem[] | undefined };
      await queryClient.cancelQueries({ queryKey: favoritesKey });
      const previous = queryClient.getQueryData<ProductItem[]>(favoritesKey);

      queryClient.setQueryData<ProductItem[]>(favoritesKey, (old = []) =>
        currentlyFav
          ? old.filter((item) => item.id !== product.id)
          : old.some((item) => item.id === product.id)
            ? old
            : [product, ...old],
      );

      return { previous };
    },
    onSuccess: (nextFav) => {
      showToast(nextFav ? 'تمت الإضافة للمفضلة' : 'تمت الإزالة من المفضلة', 'info');
    },
    onError: (err, _currentlyFav, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(favoritesKey, context.previous);
      }
      showToast(extractErrorMessage(err), 'error');
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: favoritesKey });
    },
  });

  const toggleFavorite = () => {
    if (!product) return;
    if (!token) {
      showToast('سجّل دخولك لحفظ المنتجات في المفضلة.', 'warning');
      router.push('/(auth)/login');
      return;
    }
    if (mutation.isPending) return;
    mutation.mutate(isFavorite);
  };

  return {
    isFavorite,
    isPending: mutation.isPending,
    toggleFavorite,
  };
}
