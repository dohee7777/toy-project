import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

// SR-01 최근 검색어. 서버 API 없이 기기에 저장 (명세 3장)
// 최근 것부터 최대 10개, 같은 검색어는 맨 앞으로
const KEY = "recentSearches";
const MAX = 10;

async function read(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

async function write(list: string[]) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // 저장 실패해도 검색은 계속 진행
  }
}

export async function addRecentSearch(keyword: string) {
  const k = keyword.trim();
  if (!k) return;
  const list = await read();
  await write([k, ...list.filter((v) => v !== k)].slice(0, MAX));
}

export function useRecentSearches() {
  const [list, setList] = useState<string[]>([]);

  const reload = useCallback(() => {
    read().then(setList);
  }, []);

  useEffect(reload, [reload]);

  const remove = async (keyword: string) => {
    const next = list.filter((v) => v !== keyword);
    setList(next);
    await write(next);
  };

  const clear = async () => {
    setList([]);
    await write([]);
  };

  return { list, reload, remove, clear };
}
