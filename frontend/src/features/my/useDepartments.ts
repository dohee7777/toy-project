import { useEffect, useState } from "react";

import { authApi, type Department } from "@/api/auth";

// 학과 목록 (GET /meta/departments). 마이 화면들에서 code → 이름으로 바꿀 때 사용. 앱이 켜져 있는 동안 한 번만 받음
let cache: Department[] | null = null;
let loading: Promise<Department[]> | null = null;

function load() {
  loading ??= authApi
    .getDepartments()
    .then(({ items }) => (cache = items))
    .catch(() => {
      loading = null;
      return [] as Department[];
    });
  return loading;
}

export function useDepartments() {
  const [list, setList] = useState<Department[]>(cache ?? []);
  useEffect(() => {
    if (cache) return;
    let cancelled = false;
    load().then((items) => !cancelled && setList(items));
    return () => {
      cancelled = true;
    };
  }, []);
  return list;
}

// /users/me 학과는 code 지만, 이름이 오는 경우도 있어서 둘 다 맞춰 봄
export function findDepartment(list: Department[], value: string) {
  return list.find((d) => d.code === value || d.name === value);
}

export const departmentName = (list: Department[], value: string | undefined) =>
  value ? (findDepartment(list, value)?.name ?? value) : "";
