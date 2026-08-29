import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useForm, type Control } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clipboard,
  ExternalLink,
  Film,
  Link2,
  Loader2,
  LockKeyhole,
  LogOut,
  MessageCircle,
  MessageSquareText,
  PanelLeft,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  Trash2,
  Unplug,
  Users,
  X,
} from 'lucide-react';
import {
  getGetBotStatusQueryKey,
  getGetSettingsQueryKey,
  getGetVideosQueryKey,
  useCheckChannel,
  useCreateVideo,
  useDeleteVideo,
  useGetBotStatus,
  useGetSettings,
  useGetVideos,
  useUpdateSettings,
  type BotStatus,
  type ChannelCheck,
  type Settings,
  type SettingsInput,
  type VideoInput,
  type VideoLink,
} from '@workspace/api-client-react';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Notice = {
  kind: 'success' | 'error';
  text: string;
};

const emptySettings: SettingsInput = {
  gateChannel: '',
  gateJoinLink: '',
  gatePromptText: 'Join the required channel to unlock this video',
  sourceChannel: '',
  sourceChannelLink: '',
};

function formatDate(value?: string) {
  if (!value) return 'Not saved yet';
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

function shortenLink(link: string) {
  return link.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

function ShellIcon({ children, active = false }: { children: ReactNode; active?: boolean }) {
  return (
    <div className={cn(
      'flex h-9 w-9 items-center justify-center rounded-xl transition-colors',
      active ? 'bg-[hsl(var(--sidebar-primary)/.16)] text-[hsl(var(--sidebar-primary))]' : 'text-[hsl(var(--sidebar-foreground)/.56)]',
    )}>
      {children}
    </div>
  );
}

function LoadingBlock() {
  return (
    <div className="space-y-4" data-testid="loading-dashboard">
      <div className="skeleton-shimmer h-36 rounded-[1.5rem]" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="skeleton-shimmer h-72 rounded-[1.5rem]" />
        <div className="skeleton-shimmer h-72 rounded-[1.5rem]" />
      </div>
    </div>
  );
}

function QueryError({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-[hsl(var(--destructive)/.24)] bg-[hsl(var(--destructive)/.07)] p-4 text-sm" data-testid="status-query-error">
      <div className="flex items-start gap-3">
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(var(--destructive))]" />
        <div>
          <p className="font-semibold text-[hsl(var(--foreground))]">Could not load data</p>
          <p className="mt-0.5 text-[hsl(var(--muted-foreground))]">{label}</p>
        </div>
      </div>
      <Button type="button" variant="outline" size="sm" className="shrink-0 border-[hsl(var(--destructive)/.3)]" onClick={onRetry} data-testid="button-retry-query">
        <RefreshCw className="mr-2 h-3.5 w-3.5" /> Try again
      </Button>
    </div>
  );
}

function SettingField({
  control,
  name,
  label,
  placeholder,
  description,
  icon,
}: {
  control: Control<SettingsInput>;
  name: keyof SettingsInput;
  label: string;
  placeholder: string;
  description: string;
  icon: ReactNode;
}) {
  return (
    <FormField
      control={control}
      name={name}
      rules={{ required: 'This field is required.' }}
      render={({ field }) => (
        <FormItem>
          <FormLabel className="flex items-center gap-2 text-[0.72rem] font-bold uppercase tracking-[0.13em] text-[hsl(var(--muted-foreground))]">
            <span className="text-[hsl(var(--primary))]">{icon}</span>{label}
          </FormLabel>
          <FormControl>
            <Input
              {...field}
              value={field.value ?? ''}
              placeholder={placeholder}
              className="h-11 rounded-xl border-[hsl(var(--border))] bg-[hsl(var(--background)/.52)] px-3.5 text-sm shadow-none transition-all placeholder:text-[hsl(var(--muted-foreground)/.72)] focus:border-[hsl(var(--primary)/.62)] focus:bg-[hsl(var(--card))] focus:ring-4 focus:ring-[hsl(var(--primary)/.1)]"
              data-testid={`input-${name}`}
            />
          </FormControl>
          <FormDescription className="text-[0.72rem] leading-relaxed text-[hsl(var(--muted-foreground))]">{description}</FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function SetupCard({
  settings,
  settingsLoading,
  onSaved,
}: {
  settings: Settings | undefined;
  settingsLoading: boolean;
  onSaved: (notice: Notice) => void;
}) {
  const queryClient = useQueryClient();
  const updateSettings = useUpdateSettings();
  const form = useForm<SettingsInput>({ defaultValues: emptySettings });

  useEffect(() => {
    if (settings) {
      form.reset({
        gateChannel: settings.gateChannel ?? '',
        gateJoinLink: settings.gateJoinLink ?? '',
        gatePromptText: settings.gatePromptText ?? '',
        sourceChannel: settings.sourceChannel ?? '',
        sourceChannelLink: settings.sourceChannelLink ?? '',
      });
    }
  }, [settings, form]);

  const onSubmit = (values: SettingsInput) => {
    updateSettings.mutate({ data: values }, {
      onSuccess: (saved) => {
        form.reset({
          gateChannel: saved.gateChannel ?? '',
          gateJoinLink: saved.gateJoinLink ?? '',
          gatePromptText: saved.gatePromptText ?? '',
          sourceChannel: saved.sourceChannel ?? '',
          sourceChannelLink: saved.sourceChannelLink ?? '',
        });
        queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
        onSaved({ kind: 'success', text: 'Channel setup saved.' });
      },
      onError: () => onSaved({ kind: 'error', text: 'Could not save. Please check the channel details and try again.' }),
    });
  };

  return (
    <section className="rounded-[1.45rem] border border-[hsl(var(--card-border))] bg-[hsl(var(--card)/.9)] p-5 shadow-[0_18px_50px_-34px_hsl(var(--foreground)/.45)] sm:p-6" data-testid="card-channel-setup">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[hsl(var(--primary)/.1)] text-[hsl(var(--primary))]"><Settings2 className="h-3.5 w-3.5" /></span>
            <span className="text-[0.68rem] font-extrabold uppercase tracking-[0.18em] text-[hsl(var(--primary))]">Channel setup</span>
          </div>
          <h2 className="font-sans text-xl font-extrabold tracking-[-.03em] text-[hsl(var(--foreground))] sm:text-2xl">Two channels, one setup</h2>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">The gate channel verifies access, while the source channel provides the video.</p>
        </div>
        <div className="hidden rounded-full border border-[hsl(var(--border))] px-2.5 py-1 text-[0.65rem] font-bold text-[hsl(var(--muted-foreground))] sm:block">STEP 01 / 02</div>
      </div>

      {settingsLoading ? (
        <div className="space-y-4" data-testid="loading-settings-form">
          <div className="grid gap-5 sm:grid-cols-2"><div className="skeleton-shimmer h-20 rounded-xl" /><div className="skeleton-shimmer h-20 rounded-xl" /><div className="skeleton-shimmer h-20 rounded-xl" /><div className="skeleton-shimmer h-20 rounded-xl" /></div>
        </div>
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
              <SettingField control={form.control} name="gateChannel" label="Gate channel" placeholder="@your_gate_channel" description="Members join this channel to unlock videos." icon={<LockKeyhole className="h-3.5 w-3.5" />} />
              <SettingField control={form.control} name="gateJoinLink" label="Gate join link" placeholder="https://t.me/+..." description="Enter a public or private invite link." icon={<Link2 className="h-3.5 w-3.5" />} />
              <FormField control={form.control} name="gatePromptText" render={({ field }) => <FormItem className="sm:col-span-2"><FormLabel className="flex items-center gap-2 text-[0.72rem] font-bold uppercase tracking-[0.13em] text-[hsl(var(--muted-foreground))]"><span className="text-[hsl(var(--primary))]"><MessageSquareText className="h-3.5 w-3.5" /></span>Unlock prompt text</FormLabel><FormControl><Input {...field} value={field.value ?? ''} placeholder="Join the required channel to unlock this video" className="h-11 rounded-xl border-[hsl(var(--border))] bg-[hsl(var(--background)/.52)] px-3.5 text-sm shadow-none transition-all placeholder:text-[hsl(var(--muted-foreground)/.72)] focus:border-[hsl(var(--primary)/.62)] focus:bg-[hsl(var(--card))] focus:ring-4 focus:ring-[hsl(var(--primary)/.1)]" data-testid="input-gate-prompt-text" /></FormControl><FormDescription className="text-[0.72rem] leading-relaxed text-[hsl(var(--muted-foreground))]">The first line of the bot's unlock message. Leave blank to omit it.</FormDescription><FormMessage /></FormItem>} />
              <SettingField control={form.control} name="sourceChannel" label="Source channel" placeholder="@your_video_channel" description="The channel where the original video is posted." icon={<Film className="h-3.5 w-3.5" />} />
              <SettingField control={form.control} name="sourceChannelLink" label="Source channel link" placeholder="https://t.me/..." description="Give the bot admin access to this channel." icon={<Send className="h-3.5 w-3.5" />} />
            </div>
            <div className="flex flex-col gap-3 border-t border-[hsl(var(--border)/.75)] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Last updated: <span className="font-semibold text-[hsl(var(--foreground)/.72)]">{formatDate(settings?.updatedAt)}</span></p>
              <Button type="submit" disabled={updateSettings.isPending} className="h-11 rounded-xl bg-[hsl(var(--primary))] px-5 font-bold text-[hsl(var(--primary-foreground))] shadow-[0_10px_20px_-12px_hsl(var(--primary))] hover:bg-[hsl(var(--primary)/.9)]" data-testid="button-save-settings">
                {updateSettings.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                {updateSettings.isPending ? 'Saving…' : 'Save setup'}
              </Button>
            </div>
          </form>
        </Form>
      )}
    </section>
  );
}

function ReadinessCard({ status, check }: { status: BotStatus | undefined; check: ChannelCheck | undefined }) {
  const checkChannel = useCheckChannel();
  const queryClient = useQueryClient();
  const [localCheck, setLocalCheck] = useState<ChannelCheck | undefined>(check);

  useEffect(() => setLocalCheck(check), [check]);

  const configured = Boolean(status?.configured);
  const allAccess = localCheck?.success ?? configured;
  const readiness = !status ? 0 : configured ? (allAccess ? 100 : 68) : 25;

  const runCheck = () => {
    checkChannel.mutate(undefined, {
      onSuccess: (result) => {
        setLocalCheck(result);
        queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
      },
    });
  };

  return (
    <section className="relative overflow-hidden rounded-[1.5rem] border border-[hsl(169_46%_32%/.3)] bg-[linear-gradient(115deg,hsl(194_40%_17%)_0%,hsl(193_36%_23%)_70%,hsl(169_46%_32%)_160%)] p-5 text-[hsl(var(--sidebar-foreground))] shadow-[0_22px_55px_-35px_hsl(194_40%_17%/.8)] sm:p-6" data-testid="card-readiness">
      <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full border-[1.5rem] border-[hsl(var(--sidebar-primary)/.07)]" />
      <div className="absolute -bottom-32 right-24 h-64 w-64 rounded-full border border-[hsl(var(--sidebar-primary)/.12)]" />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <div className={cn('mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[hsl(var(--sidebar-primary)/.25)] bg-[hsl(var(--sidebar-primary)/.12)] text-[hsl(var(--sidebar-primary))]', allAccess && 'status-pulse')}>
            {allAccess ? <ShieldCheck className="h-6 w-6" /> : <Unplug className="h-6 w-6" />}
          </div>
          <div>
            <p className="mb-1 text-[0.68rem] font-bold uppercase tracking-[.18em] text-[hsl(var(--sidebar-primary))]">System readiness</p>
            <h2 className="text-xl font-extrabold tracking-[-.035em] sm:text-2xl">{allAccess ? 'Gate is ready to run' : 'One more step'}</h2>
            <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-[hsl(var(--sidebar-foreground)/.68)]">
              {localCheck?.message ?? (configured ? 'Setup saved. Check the bot channel access.' : 'Save the channel setup first, then run an access check.')}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3 lg:flex-col lg:items-end">
          <div className="flex items-center gap-3">
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[hsl(var(--sidebar-foreground)/.13)] sm:w-36">
              <div className="h-full rounded-full bg-[hsl(var(--sidebar-primary))] transition-all duration-500" style={{ width: `${readiness}%` }} />
            </div>
            <span className="font-mono text-xs font-medium text-[hsl(var(--sidebar-foreground)/.75)]">{readiness}%</span>
          </div>
          <Button type="button" variant="outline" onClick={runCheck} disabled={checkChannel.isPending || !configured} className="h-10 rounded-xl border-[hsl(var(--sidebar-foreground)/.22)] bg-transparent px-3.5 text-xs font-bold text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-foreground)/.1)] disabled:opacity-45" data-testid="button-check-channels">
            {checkChannel.isPending ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-2 h-3.5 w-3.5" />}
            {checkChannel.isPending ? 'Checking…' : 'Access check'}
          </Button>
        </div>
      </div>
      {checkChannel.isError && <p className="relative mt-4 flex items-center gap-2 text-xs text-[hsl(var(--accent))]" data-testid="status-check-error"><CircleAlert className="h-3.5 w-3.5" /> Access check failed. Check the bot connection.</p>}
      {localCheck && !localCheck.success && (
        <div className="relative mt-5 grid gap-2 border-t border-[hsl(var(--sidebar-foreground)/.12)] pt-4 text-xs sm:grid-cols-2">
          <AccessLine label="Gate channel access" ok={localCheck.gateAccess} />
          <AccessLine label="Source channel access" ok={localCheck.sourceAccess} />
        </div>
      )}
    </section>
  );
}

function AccessLine({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className="flex items-center gap-2 text-[hsl(var(--sidebar-foreground)/.72)]">
       {ok ? <CheckCircle2 className="h-3.5 w-3.5 text-[hsl(var(--sidebar-primary))]" /> : <CircleAlert className="h-3.5 w-3.5 text-[hsl(var(--accent))]" />}
      {label}: <span className={ok ? 'text-[hsl(var(--sidebar-primary))]' : 'text-[hsl(var(--accent))]'}>{ok ? 'OK' : 'Required'}</span>
    </div>
  );
}

function StatsStrip({ status, videos }: { status: BotStatus | undefined; videos: VideoLink[] }) {
  const items = [
    { label: 'Generated videos', value: status?.videoCount ?? videos.length, icon: <Film className="h-4 w-4" />, tone: 'teal' },
    { label: 'Total unlocks', value: status?.unlockedCount ?? videos.reduce((total, video) => total + video.unlocks, 0), icon: <Users className="h-4 w-4" />, tone: 'gold' },
    { label: 'Bot polling', value: status?.polling ? 'Active' : 'Paused', icon: <Radio className="h-4 w-4" />, tone: status?.polling ? 'green' : 'muted' },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" data-testid="stats-overview">
      {items.map((item) => (
        <div key={item.label} className="flex items-center justify-between rounded-2xl border border-[hsl(var(--border)/.8)] bg-[hsl(var(--card)/.7)] px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className={cn('flex h-9 w-9 items-center justify-center rounded-xl', item.tone === 'gold' ? 'bg-[hsl(var(--accent)/.18)] text-[hsl(28_72%_45%)]' : item.tone === 'green' ? 'bg-[hsl(141_37%_50%/.14)] text-[hsl(141_37%_40%)]' : item.tone === 'muted' ? 'bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]' : 'bg-[hsl(var(--primary)/.11)] text-[hsl(var(--primary))]')}>{item.icon}</div>
            <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))]">{item.label}</span>
          </div>
          <strong className="font-mono text-base text-[hsl(var(--foreground))]" data-testid={`text-stat-${item.label.toLowerCase().replace(' ', '-')}`}>{item.value}</strong>
        </div>
      ))}
    </div>
  );
}

function CreateLinkCard({ onCreated }: { onCreated: (notice: Notice) => void }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const createVideo = useCreateVideo();
  const form = useForm<VideoInput>({ defaultValues: { title: '', sourceMessageId: 0 } });

  const submit = (values: VideoInput) => {
    createVideo.mutate({ data: { title: values.title, sourceMessageId: Number(values.sourceMessageId) } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetVideosQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
        form.reset({ title: '', sourceMessageId: 0 });
        setOpen(false);
         onCreated({ kind: 'success', text: 'New gated link created.' });
      },
       onError: () => onCreated({ kind: 'error', text: 'Could not create the link. Check the message ID and try again.' }),
    });
  };

  return (
    <section className="rounded-[1.45rem] border border-[hsl(var(--card-border))] bg-[hsl(var(--card)/.9)] p-5 shadow-[0_18px_50px_-34px_hsl(var(--foreground)/.45)] sm:p-6" data-testid="card-create-link">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="mb-2 flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[hsl(var(--accent)/.2)] text-[hsl(28_72%_45%)]"><Plus className="h-3.5 w-3.5" /></span><span className="text-[0.68rem] font-extrabold uppercase tracking-[.18em] text-[hsl(28_72%_45%)]">New gate link</span></div>
          <h2 className="text-xl font-extrabold tracking-[-.03em] text-[hsl(var(--foreground))]">Create a video gate</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">Enter the source channel message ID to create a shareable bot link.</p>
        </div>
        {!open && <button type="button" onClick={() => setOpen(true)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--accent))] text-[hsl(var(--accent-foreground))] shadow-[0_8px_18px_-10px_hsl(28_72%_45%)] transition-transform hover:-translate-y-0.5" data-testid="button-open-create-link"><Plus className="h-5 w-5" /></button>}
      </div>
      {open && (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="mt-5 space-y-4 border-t border-[hsl(var(--border)/.75)] pt-5" data-testid="form-create-video">
             <FormField control={form.control} name="title" rules={{ required: 'Video title is required.' }} render={({ field }) => <FormItem><FormLabel className="text-xs font-bold text-[hsl(var(--foreground))]">Video title</FormLabel><FormControl><Input {...field} placeholder="Example: Friday discussion" className="h-11 rounded-xl bg-[hsl(var(--background)/.55)]" data-testid="input-video-title" /></FormControl><FormMessage /></FormItem>} />
             <FormField control={form.control} name="sourceMessageId" rules={{ required: 'Message ID is required.', min: { value: 1, message: 'ID must be 1 or greater.' } }} render={({ field }) => <FormItem><FormLabel className="text-xs font-bold text-[hsl(var(--foreground))]">Source Message ID</FormLabel><FormControl><Input {...field} type="number" min="1" placeholder="Example: 247" className="h-11 rounded-xl bg-[hsl(var(--background)/.55)] font-mono" data-testid="input-source-message-id" /></FormControl><FormDescription className="text-[0.72rem]">Open the Telegram post and enter the number at the end of its URL.</FormDescription><FormMessage /></FormItem>} />
             <div className="flex gap-2 pt-1"><Button type="submit" disabled={createVideo.isPending} className="h-10 flex-1 rounded-xl bg-[hsl(var(--primary))] font-bold" data-testid="button-create-video">{createVideo.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Link2 className="mr-2 h-4 w-4" />}{createVideo.isPending ? 'Creating…' : 'Create gated link'}</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)} className="h-10 rounded-xl" data-testid="button-cancel-create"><X className="mr-1.5 h-4 w-4" /> Cancel</Button></div>
          </form>
        </Form>
      )}
      {!open && <div className="mt-5 flex items-center gap-2 rounded-xl bg-[hsl(var(--background)/.7)] px-3.5 py-3 text-xs text-[hsl(var(--muted-foreground))]"><MessageCircle className="h-4 w-4 text-[hsl(var(--primary))]" /> Keep the video title and message ID ready.</div>}
    </section>
  );
}

function VideoList({ videos, loading, onNotice }: { videos: VideoLink[]; loading: boolean; onNotice: (notice: Notice) => void }) {
  const queryClient = useQueryClient();
  const deleteVideo = useDeleteVideo();
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const copyLink = async (video: VideoLink) => {
    try {
      await navigator.clipboard.writeText(video.botLink);
      setCopiedId(video.id);
      onNotice({ kind: 'success', text: 'Link copied to clipboard.' });
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      onNotice({ kind: 'error', text: 'Could not copy the link. Please copy it manually.' });
    }
  };

  const removeVideo = (video: VideoLink) => {
    if (!window.confirm(`Delete the link for “${video.title}”?`)) return;
    deleteVideo.mutate({ id: video.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetVideosQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
        onNotice({ kind: 'success', text: 'Gated link deleted.' });
      },
      onError: () => onNotice({ kind: 'error', text: 'Could not delete the link. Please try again.' }),
    });
  };

  const sortedVideos = useMemo(() => [...videos].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [videos]);

  return (
    <section className="rounded-[1.45rem] border border-[hsl(var(--card-border))] bg-[hsl(var(--card)/.9)] shadow-[0_18px_50px_-34px_hsl(var(--foreground)/.45)]" data-testid="section-video-links">
      <div className="flex items-center justify-between border-b border-[hsl(var(--border)/.75)] px-5 py-5 sm:px-6">
        <div><p className="text-[0.68rem] font-extrabold uppercase tracking-[.18em] text-[hsl(var(--muted-foreground))]">Your library</p><h2 className="mt-1 text-xl font-extrabold tracking-[-.03em] text-[hsl(var(--foreground))]">Gated video links</h2></div>
        <span className="rounded-full bg-[hsl(var(--primary)/.1)] px-2.5 py-1 font-mono text-xs font-medium text-[hsl(var(--primary))]" data-testid="text-video-count">{videos.length.toString().padStart(2, '0')} links</span>
      </div>
      {loading ? (
        <div className="space-y-3 p-5" data-testid="loading-videos">{[1, 2, 3].map((item) => <div key={item} className="skeleton-shimmer h-16 rounded-xl" />)}</div>
      ) : sortedVideos.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center" data-testid="empty-video-links">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[hsl(var(--muted))] text-[hsl(var(--primary))]"><Film className="h-6 w-6" /></div>
          <h3 className="font-bold text-[hsl(var(--foreground))]">No gate links yet</h3>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">Create your first gated video link using the form above.</p>
        </div>
      ) : (
        <div className="divide-y divide-[hsl(var(--border)/.65)]">
          {sortedVideos.map((video) => (
            <div key={video.id} className="group flex flex-col gap-4 px-5 py-4 transition-colors hover:bg-[hsl(var(--background)/.55)] sm:flex-row sm:items-center sm:px-6" data-testid={`row-video-${video.id}`}>
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--primary)/.1)] text-[hsl(var(--primary))]"><Film className="h-4.5 w-4.5" /></div>
                <div className="min-w-0"><h3 className="truncate text-sm font-bold text-[hsl(var(--foreground))]" data-testid={`text-video-title-${video.id}`}>{video.title}</h3><div className="mt-1 flex items-center gap-2 text-[0.68rem] text-[hsl(var(--muted-foreground))]"><span className="font-mono">#{video.sourceMessageId}</span><span className="h-1 w-1 rounded-full bg-[hsl(var(--border))]" /><span>{formatDate(video.createdAt)}</span></div></div>
              </div>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <div className="flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))]" title="Unlocks"><Users className="h-3.5 w-3.5" /><span className="font-mono font-medium" data-testid={`text-video-unlocks-${video.id}`}>{video.unlocks}</span><span className="hidden sm:inline">unlocks</span></div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => copyLink(video)} className="flex h-9 items-center gap-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-2.5 text-xs font-bold text-[hsl(var(--primary))] transition-colors hover:border-[hsl(var(--primary)/.4)] hover:bg-[hsl(var(--primary)/.06)]" data-testid={`button-copy-link-${video.id}`}>{copiedId === video.id ? <Check className="h-3.5 w-3.5" /> : <Clipboard className="h-3.5 w-3.5" />}{copiedId === video.id ? 'Copied' : 'Copy link'}</button>
                  <a href={video.botLink} target="_blank" rel="noreferrer" className="flex h-9 w-9 items-center justify-center rounded-lg border border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] transition-colors hover:border-[hsl(var(--primary)/.4)] hover:text-[hsl(var(--primary))]" data-testid={`link-open-video-${video.id}`} aria-label={`Open ${video.title}`}><ExternalLink className="h-3.5 w-3.5" /></a>
                  <button type="button" onClick={() => removeVideo(video)} disabled={deleteVideo.isPending} className="flex h-9 w-9 items-center justify-center rounded-lg text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--destructive)/.08)] hover:text-[hsl(var(--destructive))] disabled:opacity-45" data-testid={`button-delete-video-${video.id}`} aria-label={`Delete ${video.title}`}><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function Home({ onLogout }: { onLogout: () => void }) {
  const queryClient = useQueryClient();
  const botStatusQuery = useGetBotStatus({ query: { queryKey: getGetBotStatusQueryKey() } });
  const settingsQuery = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const videosQuery = useGetVideos({ query: { queryKey: getGetVideosQueryKey() } });
  const [notice, setNotice] = useState<Notice | null>(null);
  const videos = videosQuery.data ?? [];

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const botUsername = botStatusQuery.data?.botUsername;
  const hasQueryError = botStatusQuery.isError || settingsQuery.isError || videosQuery.isError;

  return (
    <div className="dashboard-noise min-h-[100dvh] bg-transparent font-sans text-[hsl(var(--foreground))]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[238px] flex-col border-r border-[hsl(var(--sidebar-border))] bg-[hsl(var(--sidebar))] px-4 py-5 text-[hsl(var(--sidebar-foreground))] lg:flex">
        <div className="flex items-center gap-3 px-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-[13px] bg-[hsl(var(--sidebar-primary))] text-[hsl(var(--sidebar-primary-foreground))]"><LockKeyhole className="h-[18px] w-[18px]" /><span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-[hsl(var(--sidebar))] bg-[hsl(var(--accent))]" /></div>
          <div><p className="text-[0.98rem] font-extrabold tracking-[-.04em]">Gateflow</p><p className="font-mono text-[0.58rem] uppercase tracking-[.16em] text-[hsl(var(--sidebar-foreground)/.48)]">for Telegram</p></div>
        </div>
        <div className="mt-11 px-3 text-[0.62rem] font-bold uppercase tracking-[.18em] text-[hsl(var(--sidebar-foreground)/.38)]">Workspace</div>
        <nav className="mt-3 space-y-1" aria-label="Main navigation">
          <a href="#overview" className="flex items-center gap-2.5 rounded-xl bg-[hsl(var(--sidebar-accent))] px-3 py-2.5 text-sm font-bold text-[hsl(var(--sidebar-foreground))]" data-testid="link-overview"><ShellIcon active><PanelLeft className="h-[17px] w-[17px]" /></ShellIcon>Overview</a>
          <a href="#video-links" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[hsl(var(--sidebar-foreground)/.63)] transition-colors hover:bg-[hsl(var(--sidebar-accent)/.7)] hover:text-[hsl(var(--sidebar-foreground))]" data-testid="link-video-links"><ShellIcon><Link2 className="h-[17px] w-[17px]" /></ShellIcon>Video links</a>
        </nav>
        <div className="mt-auto rounded-2xl border border-[hsl(var(--sidebar-border))] bg-[hsl(var(--sidebar-accent)/.5)] p-3.5">
          <div className="mb-2 flex items-center gap-2 text-[hsl(var(--sidebar-primary))]"><ShieldCheck className="h-4 w-4" /><span className="text-xs font-bold">Secure by design</span></div>
           <p className="text-[0.68rem] leading-relaxed text-[hsl(var(--sidebar-foreground)/.52)]">Your channel access is used only by the bot.</p>
        </div>
        <div className="mt-4 flex items-center gap-2 px-3 text-[0.66rem] text-[hsl(var(--sidebar-foreground)/.43)]"><div className={cn('h-1.5 w-1.5 rounded-full', botStatusQuery.data?.polling ? 'bg-[hsl(var(--sidebar-primary))]' : 'bg-[hsl(var(--accent))]')} /> Bot {botStatusQuery.data?.polling ? 'polling active' : 'awaiting setup'}</div>
      </aside>

      <div className="lg:pl-[238px]">
        <header className="sticky top-0 z-20 border-b border-[hsl(var(--border)/.7)] bg-[hsl(var(--background)/.86)] px-5 py-3 backdrop-blur-xl sm:px-8 lg:px-10">
          <div className="mx-auto flex max-w-[1340px] items-center justify-between">
            <div className="flex items-center gap-3 lg:hidden"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]"><LockKeyhole className="h-4 w-4" /></div><span className="font-extrabold tracking-[-.04em]">Gateflow</span></div>
            <div className="hidden items-center gap-2 text-xs font-semibold text-[hsl(var(--muted-foreground))] lg:flex"><span className="text-[hsl(var(--primary))]">Workspace</span><ChevronRight className="h-3.5 w-3.5" /><span>Overview</span></div>
            <div className="flex items-center gap-2.5">
              <div className="hidden items-center gap-2 rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--card)/.58)] py-1.5 pl-1.5 pr-3 text-xs sm:flex" data-testid="status-bot-identity"><div className="flex h-6 w-6 items-center justify-center rounded-full bg-[hsl(var(--primary)/.12)] text-[hsl(var(--primary))]"><Send className="h-3 w-3" /></div><span className="font-semibold">{botUsername ? `@${botUsername.replace(/^@/, '')}` : 'Bot not connected'}</span><span className={cn('h-1.5 w-1.5 rounded-full', botStatusQuery.data?.polling ? 'bg-[hsl(141_37%_50%)]' : 'bg-[hsl(var(--accent))]')} /></div>
              <button type="button" onClick={() => { queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() }); queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() }); queryClient.invalidateQueries({ queryKey: getGetVideosQueryKey() }); }} className="flex h-9 w-9 items-center justify-center rounded-xl border border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--card))] hover:text-[hsl(var(--primary))]" data-testid="button-refresh-dashboard" aria-label="Refresh dashboard"><RefreshCw className={cn('h-4 w-4', botStatusQuery.isFetching && 'animate-spin')} /></button>
               <button type="button" onClick={onLogout} className="flex h-9 w-9 items-center justify-center rounded-xl border border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] transition-colors hover:bg-[hsl(var(--card))] hover:text-[hsl(var(--destructive))]" data-testid="button-logout" aria-label="Log out"><LogOut className="h-4 w-4" /></button>
            </div>
          </div>
        </header>

        <main id="overview" className="mx-auto max-w-[1340px] px-5 pb-16 pt-8 sm:px-8 lg:px-10 lg:pt-11">
          <div className="mb-8 animate-rise">
           <p className="mb-2 font-mono text-[0.68rem] font-medium uppercase tracking-[.16em] text-[hsl(var(--primary))]">CONTROL ROOM <span className="mx-1.5 text-[hsl(var(--border))]">/</span> TODAY</p>
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div><h1 className="max-w-3xl text-[2.25rem] font-extrabold leading-[1.04] tracking-[-.065em] text-[hsl(var(--foreground))] sm:text-[3.25rem]">Video unlock,<br /><span className="text-[hsl(var(--primary))]">without the guesswork.</span></h1><p className="mt-4 max-w-xl text-sm leading-7 text-[hsl(var(--muted-foreground))] sm:text-base">Share gated videos from your Telegram channel with a simple, reliable workflow.</p></div>
              <div className="flex items-center gap-2 self-start rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--card)/.6)] px-3 py-2 text-xs text-[hsl(var(--muted-foreground))] md:self-end"><div className={cn('h-2 w-2 rounded-full', botStatusQuery.data?.polling ? 'status-pulse bg-[hsl(141_37%_50%)]' : 'bg-[hsl(var(--accent))]')} />{botStatusQuery.data?.polling ? 'System is live' : 'Setup in progress'}</div>
            </div>
          </div>

          {notice && <div className={cn('mb-5 flex animate-rise items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-semibold', notice.kind === 'success' ? 'border-[hsl(141_37%_50%/.25)] bg-[hsl(141_37%_50%/.09)] text-[hsl(141_37%_35%)]' : 'border-[hsl(var(--destructive)/.25)] bg-[hsl(var(--destructive)/.07)] text-[hsl(var(--destructive))]')} data-testid={`status-notice-${notice.kind}`}><span className="flex items-center gap-2">{notice.kind === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}{notice.text}</span><button type="button" onClick={() => setNotice(null)} data-testid="button-dismiss-notice" aria-label="Dismiss notification"><X className="h-4 w-4 opacity-60" /></button></div>}
          {hasQueryError && <div className="mb-5"><QueryError label="Part of the dashboard failed to load. Refresh and try again." onRetry={() => { botStatusQuery.refetch(); settingsQuery.refetch(); videosQuery.refetch(); }} /></div>}

          <div className="space-y-5">
            <div className="animate-rise animate-rise-delay-1"><ReadinessCard status={botStatusQuery.data} check={undefined} /></div>
            <div className="animate-rise animate-rise-delay-2"><StatsStrip status={botStatusQuery.data} videos={videos} /></div>
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(340px,.95fr)]">
              <div className="animate-rise animate-rise-delay-2"><SetupCard settings={settingsQuery.data} settingsLoading={settingsQuery.isLoading} onSaved={setNotice} /></div>
              <div className="animate-rise animate-rise-delay-3"><CreateLinkCard onCreated={setNotice} /></div>
            </div>
            <div id="video-links" className="animate-rise animate-rise-delay-3"><VideoList videos={videos} loading={videosQuery.isLoading} onNotice={setNotice} /></div>
          </div>
          <footer className="mt-8 flex flex-col gap-2 border-t border-[hsl(var(--border)/.65)] pt-5 text-[0.68rem] text-[hsl(var(--muted-foreground))] sm:flex-row sm:items-center sm:justify-between"><span>Gateflow · Your channel, your access rules.</span><span className="font-mono tracking-[.08em]">TELEGRAM VIDEO GATE / V1</span></footer>
        </main>
      </div>
    </div>
  );
}