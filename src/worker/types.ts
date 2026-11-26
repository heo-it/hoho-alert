/** 목록 페이지 한 행. 본문 원문·연락처는 다루지 않는다. */
export interface ListItem {
  /** 글번호(document_srl). 중복 판정 기준. */
  srl: number;
  /** 목록 화면의 일련번호 */
  no: number;
  /** 모집여부 칸 — "진행중", "기간종료" 등. 읽지 못하면 "" */
  status: string;
  /** 지역 칸 — "서울 마포구". 읽지 못하면 "" */
  region: string;
  /** "YYYY-MM-DD", 제한 없음이면 null */
  deadline: string | null;
  /** 마지막 "갱신" 시각(KST, ISO). 없으면 null */
  bumpedAt: string | null;
  title: string;
  author: string;
  url: string;
}

/** 필터 판정 결과 */
export interface Verdict {
  pass: boolean;
  /** 제외 사유(pass=false일 때) */
  reasons: string[];
  /** 통과했지만 확인하지 못한 항목 — "요일 미확인" 등 */
  tags: string[];
}

import type { Day, TimeSlot } from "./settings.ts";

/** 본문(2단계)에서 뽑아 저장하는 값. 본문 원문·연락처는 저장하지 않는다. */
export interface Extracted {
  days: Day[];
  /** "19:30" 형식, 정렬·중복 제거 */
  times: string[];
  slots: TimeSlot[];
  /** 수업 1회당 급여(원). 시급·월급 등 환산이 애매하면 null */
  payPerClass: number | null;
  /** 알림에 보여 줄 급여 표현 — "타임당 4만원" */
  payText: string | null;
  /** 하타·빈야사 등 */
  classTypes: string[];
}
