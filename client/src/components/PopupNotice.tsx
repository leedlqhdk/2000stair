import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, MessageCircle, Phone, X } from "lucide-react";
import { KAKAO_CHANNEL_URL, PHONE_DISPLAY, PHONE_HREF } from "@/lib/contact";

// 홈 공지 팝업. 공지를 바꿀 때는 NOTICE 묶음과 STORAGE_KEY만 고치면 된다.
// STORAGE_KEY를 바꾸면 예전 공지에서 "오늘 하루 보지 않기"를 누른 분에게도 새 공지가 보인다.
const STORAGE_KEY = "popup_notice_2026_12_mon_wed_full";
// "닫기"만 눌렀을 때는 이번 방문(브라우저 탭) 동안 다시 띄우지 않는다
const SESSION_KEY = `${STORAGE_KEY}_closed`;
const EASE = [0.22, 1, 0.36, 1] as const;

const NOTICE = {
  titleLines: ["월·수요일 정기청소", "일정 마감 안내"],
  // 긴 문장 대신 요일별 상태를 두 줄로 보여준다 (마감 / 상담 가능)
  status: [
    { label: "월요일 · 수요일", state: "마감", open: false },
    { label: "다른 요일", state: "상담 가능", open: true },
  ],
  description: "희망하시는 지역과 청소 주기를 알려주시면 가능한 일정을 확인해 드리겠습니다. 감사합니다.",
  cta: "카톡으로 일정 문의",
};

function nextMidnight() {
  const d = new Date();
  d.setHours(24, 0, 0, 0);
  return d.getTime();
}

function isSuppressed() {
  if (typeof window === "undefined") return false;
  try {
    if (window.sessionStorage.getItem(SESSION_KEY)) return true;
    const until = Number(window.localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(until) && Date.now() < until;
  } catch {
    return false;
  }
}

export default function PopupNotice() {
  const [open, setOpen] = useState(() => !isSuppressed());
  const reduce = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);

  const dismiss = (forToday: boolean) => {
    try {
      window.sessionStorage.setItem(SESSION_KEY, "1");
      if (forToday) window.localStorage.setItem(STORAGE_KEY, String(nextMidnight()));
    } catch {
      /* 저장소를 못 쓰는 환경에서는 이번 화면에서만 닫는다 */
    }
    setOpen(false);
  };

  // 뒤 화면 스크롤 잠금 + Esc로 닫기 + Tab이 팝업 안에서만 돌게 + 열릴 때 팝업에 포커스
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusables = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])') ?? []
      ).filter((el) => el.offsetParent !== null);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        dismiss(false);
        return;
      }
      if (e.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === dialogRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    // 버튼이 아니라 팝업 자체에 포커스를 둬, 열리자마자 버튼에 테두리가 생기지 않게 한다 (Tab을 누르면 버튼으로 이동)
    const t = window.setTimeout(() => dialogRef.current?.focus({ preventScroll: true }), 40);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const scrimAnim = reduce
    ? {}
    : { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.32, ease: "easeOut" as const } };
  const panelAnim = reduce
    ? {}
    : {
        initial: { opacity: 0, y: 28 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: 16 },
        transition: { duration: 0.55, ease: EASE },
      };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="notice-scrim"
          // 카톡·전화 클릭을 '홈 공지 팝업'에서 눌렀다고 기록한다 (lib/analytics installConversionTracking)
          data-track-location="home_popup"
          className="fixed inset-0 z-[120] flex items-end justify-center px-3 pt-3 md:items-center md:p-6"
          style={{
            background: "rgba(13,25,48,0.55)",
            backdropFilter: "blur(3px)",
            WebkitBackdropFilter: "blur(3px)",
            // 아이폰 홈 표시줄에 아래 버튼이 가리지 않게
            paddingBottom: "max(12px, env(safe-area-inset-bottom))",
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) dismiss(false);
          }}
          {...scrimAnim}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="notice-title"
            aria-describedby="notice-desc"
            tabIndex={-1}
            className="relative w-full max-w-[440px] overflow-hidden rounded-[24px] bg-white text-[#16213a] shadow-[0_24px_64px_rgba(15,40,90,0.32)] outline-none md:max-w-[500px]"
            {...panelAnim}
          >
            {/* 모바일 아래 시트 손잡이 (모양만, 기능 없음) */}
            <div className="flex justify-center pt-2.5 md:hidden" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-[#d5dbe8]" />
            </div>

            <button
              type="button"
              onClick={() => dismiss(false)}
              aria-label="공지 닫기"
              className="absolute right-3 top-3 hidden h-10 w-10 items-center justify-center rounded-full text-[#7d879e] transition-colors hover:bg-[#f2f4f9] hover:text-[#16213a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e3a78] md:flex"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="px-6 pb-6 pt-3 md:px-9 md:pb-7 md:pt-8">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.28em] text-[#3155A4] md:text-[12px]">
                    Notice
                  </p>
                  <h2
                    id="notice-title"
                    className="mt-2 font-['GmarketSans'] text-[22px] font-bold leading-[1.32] tracking-[-0.01em] md:text-[27px]"
                  >
                    {NOTICE.titleLines[0]}
                    <br />
                    {NOTICE.titleLines[1]}
                  </h2>
                </div>
                <img
                  src="/images/opt/character-wife-160.webp"
                  srcSet="/images/opt/character-wife-160.webp 160w, /images/opt/character-wife-320.webp 320w"
                  sizes="(min-width: 768px) 104px, 76px"
                  alt=""
                  aria-hidden="true"
                  width={160}
                  height={161}
                  className="h-auto w-[76px] shrink-0 md:mr-6 md:w-[104px]"
                />
              </div>

              {/* 요일별 접수 상태: 마감은 회색, 가능은 파란색으로 한눈에 */}
              <ul className="mt-5 overflow-hidden rounded-2xl border border-[#dfe5f0]" aria-label="요일별 정기청소 접수 상태">
                {NOTICE.status.map((row, index) => (
                  <li
                    key={row.label}
                    className={`flex items-center gap-3 px-4 py-3.5 md:px-5 md:py-4 ${index > 0 ? "border-t border-[#dfe5f0]" : ""} ${
                      row.open ? "bg-[#f3f7ff]" : "bg-[#f7f8fb]"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        row.open ? "bg-[#3155A4] text-white" : "bg-[#d9dee8] text-[#56607a]"
                      }`}
                      aria-hidden="true"
                    >
                      {row.open ? <Check className="h-4 w-4" strokeWidth={3} /> : <X className="h-4 w-4" strokeWidth={3} />}
                    </span>
                    <span className={`min-w-0 flex-1 text-[16px] font-bold md:text-[17px] ${row.open ? "text-[#16213a]" : "text-[#56607a]"}`}>
                      {row.label}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-[14px] font-bold ${
                        row.open ? "bg-[#3155A4] text-white" : "bg-[#e6e9f0] text-[#56607a]"
                      }`}
                    >
                      {row.state}
                    </span>
                  </li>
                ))}
              </ul>

              <p id="notice-desc" className="mt-4 break-keep text-[15px] leading-[1.7] text-[#454f66] md:text-[16px]">
                {NOTICE.description}
              </p>

              <a
                href={KAKAO_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#3155A4] text-[16px] font-bold text-white transition-colors duration-200 hover:bg-[#284a8f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e3a78]"
              >
                <MessageCircle className="h-5 w-5" />
                {NOTICE.cta}
              </a>
              <a
                href={PHONE_HREF}
                className="mx-auto mt-3 flex w-fit items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-[14px] font-semibold text-[#56607a] transition-colors hover:text-[#16213a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e3a78]"
              >
                <Phone className="h-4 w-4" />
                전화 문의
                <span className="font-extrabold tabular-nums text-[#16213a]">{PHONE_DISPLAY}</span>
              </a>
            </div>

            {/* 한 번 누르면 바로 닫히는 두 버튼 (체크 후 닫기를 따로 누를 필요 없음) */}
            <div className="grid grid-cols-2 border-t border-[#e6eaf2] bg-[#fbfcfe] text-[15px]">
              <button
                type="button"
                onClick={() => dismiss(true)}
                className="h-[52px] font-semibold text-[#56607a] transition-colors hover:bg-[#f2f4f9] hover:text-[#16213a] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1e3a78]"
              >
                오늘 하루 보지 않기
              </button>
              <button
                type="button"
                onClick={() => dismiss(false)}
                className="h-[52px] border-l border-[#e6eaf2] font-bold text-[#16213a] transition-colors hover:bg-[#f2f4f9] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1e3a78]"
              >
                닫기
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
