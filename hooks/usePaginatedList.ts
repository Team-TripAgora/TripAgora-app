/**
 * @file usePaginatedList.ts
 * @description 페이지네이션된 목록을 관리하기 위한 커스텀 훅입니다.
 */
import { useCallback, useRef, useState } from 'react';

/**
 * 데이터를 가져오는 함수의 타입 정의.
 * @template T - 목록 아이템의 타입.
 * @template Args - fetcher 함수에 전달될 추가 인자들의 타입 배열.
 * @param {number} page - 가져올 페이지 번호.
 * @param {...Args} args - 추가 인자.
 * @returns {Promise<{ data: T[]; hasNext: boolean } | null>} 데이터와 다음 페이지 존재 여부를 포함하는 객체.
 */
type Fetcher<T, Args extends any[]> = (
  page: number,
  ...args: Args
) => Promise<{ data: T[]; hasNext: boolean } | null>;

/**
 * 페이지네이션된 목록을 관리하는 커스텀 훅.
 *
 * @template T - 목록 아이템의 타입.
 * @template Args - fetcher 함수에 전달될 추가 인자들의 타입 배열.
 * @param {Fetcher<T, Args>} fetcher - 데이터를 가져오는 비동기 함수.
 * @returns {{
 *   items: T[];
 *   isLoading: boolean;
 *   error: Error | null;
 *   hasNextPage: boolean;
 *   loadMore: (...args: Args) => Promise<void>;
 *   refetch: (...args: Args) => Promise<void>;
 * }} 페이지네이션 상태와 함수들을 포함하는 객체.
 * - `items`: 현재까지 불러온 아이템 목록.
 * - `isLoading`: 데이터를 불러오는 중인지 여부.
 * - `isLoaded`: 첫 응답을 받았는지 여부.
 * - `error`: 발생한 에러 객체.
 * - `hasNextPage`: 다음 페이지가 있는지 여부.
 * - `loadMore`: 다음 페이지를 불러오는 함수.
 * - `refetch`: 목록을 새로고침하는 함수.
 */
export const usePaginatedList = <T, Args extends any[]>(
  fetcher: Fetcher<T, Args>
): {
  items: T[];
  isLoading: boolean;
  isLoaded: boolean;
  error: Error | null;
  hasNextPage: boolean;
  loadMore: (...args: Args) => Promise<void>;
  refetch: (...args: Args) => Promise<void>;
} => {
  const [items, setItems] = useState<T[]>([]);
  const [hasNextPage, setHasNextPage] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  // 첫 응답을 받았는지 여부 (처음 그릴 때 '비어 있음'이 잠깐 보이지 않게)
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // 렌더와 상관없이 바로 읽고 쓰는 값들
  const pageRef = useRef(0);
  const loadingRef = useRef(false);
  const hasNextRef = useRef(true);
  // 새로고침이 시작되면 그 전에 보낸 요청의 응답은 버린다 (필터를 바꾼 직후 옛 결과가 덮어쓰는 문제 방지)
  const requestIdRef = useRef(0);
  // 불러오는 중에 들어온 '다음 페이지' 요청. 목록 끝 도달(onEndReached)은 같은 내용 길이에서 한 번만
  // 호출되므로, 버리면 짧은 목록에서는 다음 페이지를 영영 못 불러온다.
  const pendingMoreRef = useRef<Args | null>(null);

  const fetchItems = useCallback(
    async (isRefresh: boolean, ...args: Args) => {
      if (!isRefresh && !hasNextRef.current) return;
      if (!isRefresh && loadingRef.current) {
        pendingMoreRef.current = args;
        return;
      }
      if (isRefresh) pendingMoreRef.current = null;

      const requestId = ++requestIdRef.current;
      const pageToLoad = isRefresh ? 0 : pageRef.current;
      loadingRef.current = true;
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetcher(pageToLoad, ...args);
        if (requestId !== requestIdRef.current) return;

        if (response) {
          setItems((prev) =>
            isRefresh ? response.data : [...prev, ...response.data]
          );
          pageRef.current = pageToLoad + 1;
          hasNextRef.current = response.hasNext;
        } else {
          if (isRefresh) setItems([]);
          hasNextRef.current = false;
        }
        setHasNextPage(hasNextRef.current);
      } catch (e) {
        if (requestId === requestIdRef.current) setError(e as Error);
      } finally {
        if (requestId === requestIdRef.current) {
          loadingRef.current = false;
          setIsLoading(false);
          setIsLoaded(true);
          const pending = pendingMoreRef.current;
          pendingMoreRef.current = null;
          if (pending && hasNextRef.current) fetchItems(false, ...pending);
        }
      }
    },
    [fetcher]
  );

  const loadMore = useCallback(
    (...args: Args) => fetchItems(false, ...args),
    [fetchItems]
  );

  const refetch = useCallback(
    (...args: Args) => fetchItems(true, ...args),
    [fetchItems]
  );

  return { items, isLoading, isLoaded, error, hasNextPage, loadMore, refetch };
};
