import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { fetchProducts, Product } from '@/features/products/productService';

export function useProducts(initialCategory: string = 'All') {
  const [products, setProducts] = useState<Product[]>([]);
  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const items = await fetchProducts({ q: query, category });
    setProducts(items);
    setLoading(false);
  }, [query, category]);

  useEffect(() => {
    let active = true;
    (async () => {
      const items = await fetchProducts({ q: query, category });
      if (active) {
        setProducts(items);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [query, category]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchProducts({ q: query, category }).then((items) => {
        if (active) {
          setProducts(items);
          setLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }, [query, category])
  );

  return {
    products,
    category,
    setCategory,
    query,
    setQuery,
    loading,
    refresh,
  };
}
