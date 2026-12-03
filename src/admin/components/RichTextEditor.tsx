import React, { useRef, useState } from 'react';
import { Bold, List, ListOrdered, AlignRight, AlignLeft, CornerDownLeft, Sparkles } from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (nextHtml: string) => void;
  placeholder?: string;
}

const TEMPLATES = [
  { label: 'المقاس (325ml)', text: '• المقاس: سعة قياسية 325 مل (مناسب للقهوة والشاي).\n' },
  { label: 'الخامة (سيراميك)', text: '• الخامة: سيراميك عالي الجودة بسطح أملس وطباعة ثابتة.\n' },
  { label: 'آمن للغسالة والميكروويف', text: '• الاستخدام: آمن للغسل اليومي والميكروويف دون تغير الألوان.\n' },
  { label: 'مدة التوصيل', text: '• التوصيل: من 24 إلى 72 ساعة عبر ZR EXPRESS لجميع الولايات مع الدفع عند الاستلام.\n' },
];

export default function RichTextEditor({
  value,
  onChange,
  placeholder = 'اكتب وصف المنتج وتفاصيله هنا...',
}: RichTextEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [dir, setDir] = useState<'rtl' | 'ltr'>('rtl');

  const insertSnippet = (before: string, after = '', fallback = '') => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${before}${fallback}${after}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallback;
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
    onChange(next);
    window.setTimeout(() => {
      el.focus();
      const pos = start + before.length + selected.length + after.length;
      el.setSelectionRange(pos, pos);
    }, 0);
  };

  return (
    <div dir="rtl" className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-2.5 py-2">
        <button
          type="button"
          onClick={() => insertSnippet('<b>', '</b>', 'نص عريض')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          title="عريض"
        >
          <Bold className="h-3.5 w-3.5" />
          <span className="font-arabic">عريض</span>
        </button>

        <button
          type="button"
          onClick={() => insertSnippet('<ul><li>', '</li></ul>', 'عنصر قائمة')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
          title="قائمة نقطية"
        >
          <List className="h-3.5 w-3.5" />
          <span className="font-arabic">قائمة</span>
        </button>

        <button
          type="button"
          onClick={() => insertSnippet('<ol><li>', '</li></ol>', 'خطوة 1')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
          title="قائمة مرقمة"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => insertSnippet('<br/>')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
          title="سطر جديد"
        >
          <CornerDownLeft className="h-3.5 w-3.5" />
          <span className="font-arabic">سطر جديد</span>
        </button>

        <div className="mr-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDir('rtl')}
            className={`rounded-lg px-2 py-1 text-xs cursor-pointer ${
              dir === 'rtl'
                ? 'bg-[#00AEEF] text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
            title="اتجاه عربي RTL"
          >
            <AlignRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDir('ltr')}
            className={`rounded-lg px-2 py-1 text-xs cursor-pointer ${
              dir === 'ltr'
                ? 'bg-[#00AEEF] text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
            title="اتجاه لاتيني LTR"
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Quick templates */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-[#F7FBFE] px-2.5 py-1.5">
        <span className="inline-flex items-center gap-1 font-arabic text-[11px] text-[#1B5870]">
          <Sparkles className="h-3 w-3 text-[#00AEEF]" />
          قوالب سريعة:
        </span>
        {TEMPLATES.map((tpl) => (
          <button
            key={tpl.label}
            type="button"
            onClick={() => insertSnippet(tpl.text)}
            className="rounded-lg border border-[#8ED8F8] bg-white px-2 py-0.5 font-arabic text-[11px] text-[#1B5870] hover:bg-[#EBF7FD] cursor-pointer"
          >
            + {tpl.label}
          </button>
        ))}
      </div>

      <textarea
        ref={textareaRef}
        dir={dir}
        rows={6}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full p-3 font-arabic text-sm text-slate-800 focus:outline-none resize-y"
      />
    </div>
  );
}
