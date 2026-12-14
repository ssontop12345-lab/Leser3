import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { DEFAULT_RECRUITMENT_ASSETS } from '../../data/seed';
import { useApp } from '../../context/AppContext';
import type { RecruitmentAsset, RecruitmentAssetCategory } from '../../types';
import {
  Card,
  CopyButton,
  EmptyState,
  FilterTabs,
  Icon,
  Reveal,
  SearchInput,
  SectionHeading,
} from '../../components/ui/Primitives';
import { SectionContextualTip } from '../../components/supervisor/SectionContextualTip';

const CATEGORY_TABS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'الكل' },
  { value: 'copy', label: 'نصوص ودعوات' },
  { value: 'script', label: 'سكربتات فيديو' },
  { value: 'image', label: 'صور استقطاب' },
  { value: 'video', label: 'فيديوهات' },
  { value: 'reply', label: 'ردود جاهزة' },
  { value: 'onboarding', label: 'دليل المتابعة' },
];

const CATEGORY_LABELS: Record<RecruitmentAssetCategory, string> = {
  copy: 'نص استقطاب',
  script: 'سكربت فيديو',
  image: 'صورة استقطاب',
  video: 'فيديو استقطاب',
  reply: 'رد سريع',
  onboarding: 'متابعة وتفعيل',
};

export function SupervisorLibraryPage() {
  const { supervisorAccount, recruitmentAssets } = useApp();
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  const items: RecruitmentAsset[] = useMemo(() => {
    const activeRemote = recruitmentAssets.filter((a) => a.active);
    if (activeRemote.length > 0) return activeRemote;
    return DEFAULT_RECRUITMENT_ASSETS.map((item, idx) => ({
      ...item,
      id: `default_rec_${idx + 1}`,
    }));
  }, [recruitmentAssets]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((a) => (category === 'all' ? true : a.category === category))
      .filter((a) => {
        if (!q) return true;
        return `${a.title} ${a.description ?? ''} ${a.body ?? ''} ${a.subTag ?? ''}`
          .toLowerCase()
          .includes(q);
      });
  }, [items, category, query]);

  if (!supervisorAccount) return null;

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const recruitUrl = `${originPrefix}#/recruit/${supervisorAccount.code}`;

  return (
    <div className="space-y-5">
      <SectionHeading
        overline="مكتبة مواد الاستقطاب"
        title="نصوص، سكربتات، ردود، ومواد جاهزة للاستقطاب"
        desc="مكتبة مستقلة خاصة بمشرفي الاستقطاب؛ استخدميها لدعوة شريكات جدد بصدق ووضوح مع إرفاق رابط الاستقطاب الخاص بيج."
      />

      <SectionContextualTip sectionKey="library" />

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-lilac bg-lilac-soft/35 p-3">
          <div className="min-w-0 flex-1">
            <p className="text-[0.72rem] font-semibold text-mist">رابط الاستقطاب لإرفاقه ويا كل رسالة</p>
            <p className="mark ltr-inline mt-0.5 truncate text-right text-xs text-orchid-deep">
              {recruitUrl}
            </p>
          </div>
          <CopyButton text={recruitUrl} label="نسخ الرابط" variant="primary" size="sm" />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <SearchInput value={query} onChange={setQuery} placeholder="ابحثي بالعنوان أو النص..." />
          <FilterTabs value={category} onChange={setCategory} options={CATEGORY_TABS} />
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState text="ماكو مواد استقطاب مطابقة للبحث أو التصنيف المختار." icon="layers" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item, idx) => {
            const copyPayload = item.body ? `${item.body}\n\nرابط التسجيل المباشر:\n${recruitUrl}` : recruitUrl;
            return (
              <Reveal key={item.id} delay={idx * 35}>
                <Card className="flex h-full flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <p className="text-xs text-mist">
                      {CATEGORY_LABELS[item.category]}
                      {item.subTag ? ` · ${item.subTag}` : ''}
                    </p>
                    <h3 className="text-base leading-snug text-plum">{item.title}</h3>
                    {item.description && (
                      <p className="text-xs leading-relaxed text-mist">{item.description}</p>
                    )}

                    {item.mediaUrl && (
                      <div className="overflow-hidden rounded-xl border border-sand bg-shell/50">
                        <img
                          src={item.mediaUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="max-h-60 w-full object-cover"
                        />
                      </div>
                    )}

                    {item.videoUrl && (
                      <div className="overflow-hidden rounded-xl border border-sand bg-plum/95">
                        <video
                          src={item.videoUrl}
                          controls
                          playsInline
                          preload="metadata"
                          className="max-h-64 w-full"
                        />
                      </div>
                    )}

                    {item.body && (
                      <pre className="whitespace-pre-wrap rounded-xl border border-sand bg-shell/60 p-3 font-sans text-[0.8rem] leading-relaxed text-plum">
                        {item.body}
                      </pre>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-sand/70 pt-3">
                    {item.body && (
                      <CopyButton
                        text={item.body}
                        label="نسخ النص"
                        variant="ghost"
                        size="sm"
                      />
                    )}
                    <CopyButton
                      text={copyPayload}
                      label="نسخ ويا الرابط"
                      variant="primary"
                      size="sm"
                    />
                    {(item.mediaUrl || item.videoUrl) && (
                      <a
                        href={(item.videoUrl || item.mediaUrl) ?? '#'}
                        download={item.fileName || undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-ghost px-3 py-2 text-xs"
                      >
                        <Download className="size-3.5" />
                        فتح / تحميل
                      </a>
                    )}
                  </div>
                </Card>
              </Reveal>
            );
          })}
        </div>
      )}
    </div>
  );
}
