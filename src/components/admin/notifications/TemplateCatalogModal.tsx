"use client";

import { useState } from "react";
import { BookOpen, Copy, Check, X } from "lucide-react";
import { NotificationTemplateDef } from "@/lib/notifications/templates";

interface TemplateCatalogModalProps {
  templates: NotificationTemplateDef[];
  onClose: () => void;
}

export function TemplateCatalogModal({ templates, onClose }: TemplateCatalogModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const categories = Array.from(new Set(templates.map((t) => t.category)));

  const filtered = selectedCategory === "ALL"
    ? templates
    : templates.filter((t) => t.category === selectedCategory);

  const handleCopy = (text: string, code: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-3xl rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#202631] px-6 py-4 text-white">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#3979D5]" />
            <h3 className="font-semibold text-lg text-white">Institutional Notification Templates</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category Filters */}
        <div className="flex items-center gap-1.5 p-3 border-b border-slate-200 bg-slate-50 overflow-x-auto text-xs">
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={`px-3 py-1 rounded-md font-medium transition ${
              selectedCategory === "ALL"
                ? "bg-[#202631] text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            All Templates ({templates.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-md font-medium whitespace-nowrap transition ${
                selectedCategory === cat
                  ? "bg-[#202631] text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Content List */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs">
          {filtered.map((t) => (
            <div
              key={t.code}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5 hover:border-slate-300 transition"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#202631] bg-slate-100 px-2 py-0.5 rounded">
                      {t.code}
                    </span>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      {t.category}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      Channel: <strong>{t.defaultChannel}</strong>
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm mt-1">{t.name}</h4>
                  <p className="text-slate-500 text-[11px] mt-0.5">{t.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(t.messageTemplate, t.code)}
                  className="rounded p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                  title="Copy message body"
                >
                  {copiedCode === t.code ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>

              {/* Subject */}
              <div className="rounded bg-slate-50 p-2 border border-slate-100">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Title / Subject Format
                </span>
                <p className="font-medium text-slate-800 text-xs mt-0.5">{t.titleTemplate}</p>
              </div>

              {/* Message */}
              <div className="rounded bg-slate-50 p-2 border border-slate-100">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Message Format
                </span>
                <p className="text-slate-700 text-xs mt-0.5 whitespace-pre-wrap">{t.messageTemplate}</p>
              </div>

              {/* Variables */}
              <div className="flex items-center gap-1.5 flex-wrap pt-1 text-[11px] text-slate-500">
                <span className="font-semibold text-slate-600">Placeholders:</span>
                {t.variables.map((v) => (
                  <code key={v} className="bg-slate-100 text-[#202631] px-1.5 py-0.5 rounded font-mono text-[10px]">
                    {"{{"}{v}{"}}"}
                  </code>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
