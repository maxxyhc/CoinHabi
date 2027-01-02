import type { Locale } from "./types";

export type SettingsCopy = {
  name: string; namePlaceholder: string;
  theme: string;
  language: string;
  currency: string;
  lock: string;
  cards: string; cardCount: (count: number) => string; cardName: string; cardDate: string; cardDay: (day: number) => string; addCard: string;
  removeCard: (name: string) => string; removeCardAsk: (name: string) => string;
  notify: string; notifyHelp: string; webOnly: string; blocked: string;
  reminder: { title: string; soon: (name: string, date: string) => string; today: (name: string) => string };
  demo: string; signOut: string;
  remove: string; removeWarning: string; removeType: string; removeNow: string; removing: string; removeFailed: string; cancel: string;
};

export const settingsCopy: Record<Locale, SettingsCopy> = {
  zh: {
    name: "名字", namePlaceholder: "點這裡取名",
    theme: "外觀",
    language: "語言",
    currency: "投資幣別",
    lock: "Face ID 鎖",
    cards: "信用卡繳費日", cardCount: (count) => `${count} 張`, cardName: "卡片名稱", cardDate: "繳費日", cardDay: (day) => `每月 ${day} 日`, addCard: "加入",
    removeCard: (name) => `刪除 ${name}`, removeCardAsk: (name) => `要刪除「${name}」嗎？記帳頁「債務」裡的這張卡也會一起刪除。`,
    notify: "通知我", notifyHelp: "繳費日前 3 天和當天，早上 9 點提醒。", webOnly: "繳費日會圈在記帳的月曆上。手機通知要用 iPhone App 才有。", blocked: "通知被關掉了。請到 iPhone「設定」→「通知」→ Coinhabi 打開。",
    reminder: { title: "信用卡要繳費了", soon: (name, date) => `${name} 的繳費日是 ${date}，還有 3 天。`, today: (name) => `${name} 今天是繳費日。` },
    demo: "示範模式，不會存檔", signOut: "登出",
    remove: "刪除帳號", removeWarning: "帳號和所有持倉、記帳、訂閱、債務資料會永久刪除，救不回來。", removeType: "輸入 DELETE 確認", removeNow: "永久刪除", removing: "刪除中…", removeFailed: "刪除失敗，請再試一次。", cancel: "取消",
  },
  en: {
    name: "Name", namePlaceholder: "Tap to name it",
    theme: "Look",
    language: "Language",
    currency: "Currency",
    lock: "Face ID lock",
    cards: "Credit card due dates", cardCount: (count) => String(count), cardName: "Card name", cardDate: "Due day", cardDay: (day) => `Day ${day}`, addCard: "Add",
    removeCard: (name) => `Delete ${name}`, removeCardAsk: (name) => `Delete "${name}"? It is also removed from Debts in the ledger.`,
    notify: "Notify me", notifyHelp: "At 9 am, 3 days before and on the day.", webOnly: "Due dates are circled on the ledger calendar. Phone notifications need the iPhone app.", blocked: "Notifications are off. Turn them on in iPhone Settings → Notifications → Coinhabi.",
    reminder: { title: "Credit card payment due", soon: (name, date) => `${name} is due on ${date}, in 3 days.`, today: (name) => `${name} is due today.` },
    demo: "Demo mode, nothing is saved", signOut: "Sign out",
    remove: "Delete account", removeWarning: "Your account and all holdings, ledger, subscription and debt data are deleted for good. This cannot be undone.", removeType: "Type DELETE to confirm", removeNow: "Delete for good", removing: "Deleting…", removeFailed: "Could not delete the account. Try again.", cancel: "Cancel",
  },
  es: {
    name: "Nombre", namePlaceholder: "Toca para escribir",
    theme: "Aspecto",
    language: "Idioma",
    currency: "Moneda",
    lock: "Bloqueo Face ID",
    cards: "Pagos de tarjetas", cardCount: (count) => String(count), cardName: "Nombre de la tarjeta", cardDate: "Día de pago", cardDay: (day) => `Día ${day}`, addCard: "Añadir",
    removeCard: (name) => `Eliminar ${name}`, removeCardAsk: (name) => `¿Eliminar "${name}"? También se quita de Deudas en el registro.`,
    notify: "Avisarme", notifyHelp: "A las 9:00, 3 días antes y el mismo día.", webOnly: "Los días de pago se marcan en el calendario del registro. Los avisos necesitan la app de iPhone.", blocked: "Los avisos están desactivados. Actívalos en Ajustes → Notificaciones → Coinhabi.",
    reminder: { title: "Pago de tarjeta", soon: (name, date) => `${name} vence el ${date}, en 3 días.`, today: (name) => `${name} vence hoy.` },
    demo: "Modo demo, no se guarda nada", signOut: "Cerrar sesión",
    remove: "Eliminar cuenta", removeWarning: "Tu cuenta y todos los datos de posiciones, registro, suscripciones y deudas se borran para siempre. No se puede deshacer.", removeType: "Escribe DELETE para confirmar", removeNow: "Eliminar para siempre", removing: "Eliminando…", removeFailed: "No se pudo eliminar la cuenta. Inténtalo de nuevo.", cancel: "Cancelar",
  },
  ja: {
    name: "名前", namePlaceholder: "タップして入力",
    theme: "外観",
    language: "言語",
    currency: "投資の通貨",
    lock: "Face ID ロック",
    cards: "カードの支払日", cardCount: (count) => `${count}枚`, cardName: "カード名", cardDate: "支払日", cardDay: (day) => `毎月${day}日`, addCard: "追加",
    removeCard: (name) => `${name}を削除`, removeCardAsk: (name) => `「${name}」を削除しますか？家計簿の負債からも削除されます。`,
    notify: "通知する", notifyHelp: "支払日の3日前と当日の朝9時にお知らせします。", webOnly: "支払日は家計簿のカレンダーに丸が付きます。通知には iPhone アプリが必要です。", blocked: "通知がオフです。iPhone の「設定」→「通知」→ Coinhabi でオンにしてください。",
    reminder: { title: "カードの支払日です", soon: (name, date) => `${name} の支払日は ${date}、あと3日です。`, today: (name) => `${name} は今日が支払日です。` },
    demo: "デモモード、保存されません", signOut: "ログアウト",
    remove: "アカウントを削除", removeWarning: "アカウントと、保有資産・家計簿・サブスク・ローンの全データが完全に削除され、元に戻せません。", removeType: "DELETE と入力して確認", removeNow: "完全に削除", removing: "削除中…", removeFailed: "削除できませんでした。もう一度お試しください。", cancel: "キャンセル",
  },
  ko: {
    name: "이름", namePlaceholder: "눌러서 입력",
    theme: "화면",
    language: "언어",
    currency: "투자 통화",
    lock: "Face ID 잠금",
    cards: "카드 결제일", cardCount: (count) => `${count}장`, cardName: "카드 이름", cardDate: "결제일", cardDay: (day) => `매월 ${day}일`, addCard: "추가",
    removeCard: (name) => `${name} 삭제`, removeCardAsk: (name) => `"${name}"을(를) 삭제할까요? 가계부의 부채에서도 삭제됩니다.`,
    notify: "알림 받기", notifyHelp: "결제일 3일 전과 당일 오전 9시에 알려 드립니다.", webOnly: "결제일은 가계부 달력에 표시됩니다. 알림은 iPhone 앱에서만 받을 수 있습니다.", blocked: "알림이 꺼져 있습니다. iPhone 설정 → 알림 → Coinhabi에서 켜 주세요.",
    reminder: { title: "카드 결제일 알림", soon: (name, date) => `${name} 결제일은 ${date}, 3일 남았습니다.`, today: (name) => `${name} 결제일이 오늘입니다.` },
    demo: "데모 모드, 저장되지 않음", signOut: "로그아웃",
    remove: "계정 삭제", removeWarning: "계정과 모든 보유 자산, 가계부, 구독, 부채 데이터가 영구히 삭제되며 되돌릴 수 없습니다.", removeType: "DELETE를 입력해 확인", removeNow: "영구 삭제", removing: "삭제 중…", removeFailed: "삭제하지 못했습니다. 다시 시도하세요.", cancel: "취소",
  },
};
