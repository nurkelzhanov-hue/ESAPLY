// Qaraqalpaq tili, latın álipbesi (2016). Tiykarǵı nusqa: jańa jol qosılsa, kaa-cyrl.ts ke de qosılsın.
export const latn = {
  appName: 'MY WAQIT',

  nav_home: 'Bas bet',
  nav_add: 'Qosıw',
  nav_report: 'Esabat',
  nav_settings: 'Sazlawlar',

  type_income: 'Dáramat',
  type_expense: 'Shıǵın',

  cat_salary: 'Aylıq',
  cat_other_income: 'Basqa dáramat',
  cat_daily: 'Kúndelikli shıǵınlar',
  cat_home: 'Úy shıǵınları',
  cat_credit: 'Kredit tólemi',
  cat_events: 'Toy, mereke, shaqırıqlar',
  cat_other: 'Basqa shıǵınlar',

  field_amount: 'Summa',
  field_date: 'Sáne',
  field_category: 'Kategoriya',
  field_note: 'Túsindirme',

  btn_save: 'Saqlaw',
  btn_cancel: 'Biykar etiw',
  btn_delete: 'Óshiriw',
  btn_add: 'Qosıw',

  report_month: 'Usı ay',
  report_income: 'Jámi dáramat',
  report_expense: 'Jámi shıǵın',
  report_savings: 'Jıynawǵa bólingen',
  report_left: 'Qalǵan pul',
  report_by_category: 'Qaysı jerge qansha ketti',

  settings_savings_percent: 'Jıynaw procenti',
  settings_monthly_credit: 'Aylıq kredit tólemi',
  settings_language: 'Til hám álipbe',
  lang_latn: 'Latın',
  lang_cyrl: 'Кирилл',

  empty: 'Házirshe jazıw joq',
  loading: 'Júklenip atır...',
  error_generic: 'Qáte júz berdi. Qaytadan urınıp kóriń.',
  error_amount: 'Summanı durıs kiritiń',
};

export type Dict = Record<keyof typeof latn, string>;
