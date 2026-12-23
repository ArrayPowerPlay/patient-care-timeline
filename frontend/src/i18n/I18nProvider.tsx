// Giữ ngôn ngữ đang chọn cho cả ứng dụng.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { I18nContext, createTranslator, storeLang, storedLang, type Lang } from '.'

/** Cung cấp bộ dịch, đồng thời cập nhật tên trang và thuộc tính `lang` cho trình đọc màn hình. */
export default function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(storedLang)
  const value = useMemo(() => ({ ...createTranslator(lang), setLang }), [lang])
  useEffect(() => {
    storeLang(lang)
    document.documentElement.lang = lang
    document.title = value.t('Lịch sử chăm sóc bệnh nhân đang nằm viện')
  }, [lang, value])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
