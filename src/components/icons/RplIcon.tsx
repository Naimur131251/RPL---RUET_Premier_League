"use client";

import { NIcon } from "niconhub";
import {
  Award,
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  DatabaseZap,
  Download,
  Eye,
  Flag,
  History,
  Home,
  Image as ImageIcon,
  Inbox,
  Info,
  Languages,
  LayoutDashboard,
  ListChecks,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Medal,
  Megaphone,
  Menu,
  MessageCircle,
  Monitor,
  Moon,
  Newspaper,
  Pencil,
  Phone,
  Plus,
  Radio,
  Save,
  Search,
  Settings,
  Shield,
  Smartphone,
  Star,
  Sun,
  Target,
  Timer,
  Trash2,
  TriangleAlert,
  Trophy,
  Upload,
  User,
  Users,
  X,
  Zap,
  ArrowLeft,
  ArrowRight,
  CheckCheck,
  Clock,
  Compass,
  Crown,
  EyeOff,
  Hash,
  KeyRound,
  Link2,
  Reply,
  Send,
  SendHorizontal,
  SwitchCamera,
  Video,
  VideoOff,
  WifiOff,
  type LucideIcon,
} from "lucide-react";

/**
 * RPL icon system (DESIGN-SPEC.md §10): Coder's own NIconHub package
 * (`niconhub`, <NIcon name="library:icon" />) is the primary source.
 * One library/style everywhere: Lucide outline via NIconHub
 * ("lucide:*" names, verified against the live API 2026-12-16).
 *
 * NIcon fetches SVG at runtime (cached + deduped in memory), so every
 * icon carries the matching lucide-react glyph as `fallback`: it
 * renders instantly during load/SSR and keeps working offline/PWA,
 * then swaps to the NIconHub SVG with no layout shift (same size,
 * same glyph). Colour is currentColor — set text-* on the parent.
 *
 * Size scale: inline 16 · button 18 · nav/sidebar 20 · bottom nav 22
 * · empty state 32 · hero 40.
 */
const ICONS = {
  home: { nicon: "lucide:home", fallback: Home },
  trophy: { nicon: "lucide:trophy", fallback: Trophy },
  shield: { nicon: "lucide:shield", fallback: Shield },
  calendar: { nicon: "lucide:calendar-days", fallback: CalendarDays },
  standings: { nicon: "lucide:chart-column", fallback: BarChart3 },
  medal: { nicon: "lucide:medal", fallback: Medal },
  news: { nicon: "lucide:newspaper", fallback: Newspaper },
  info: { nicon: "lucide:info", fallback: Info },
  menu: { nicon: "lucide:menu", fallback: Menu },
  close: { nicon: "lucide:x", fallback: X },
  chevronDown: { nicon: "lucide:chevron-down", fallback: ChevronDown },
  chevronRight: { nicon: "lucide:chevron-right", fallback: ChevronRight },
  chevronLeft: { nicon: "lucide:chevron-left", fallback: ChevronLeft },
  video: { nicon: "lucide:video", fallback: Video },
  videoOff: { nicon: "lucide:video-off", fallback: VideoOff },
  switchCamera: { nicon: "lucide:switch-camera", fallback: SwitchCamera },
  dashboard: { nicon: "lucide:layout-dashboard", fallback: LayoutDashboard },
  user: { nicon: "lucide:user", fallback: User },
  users: { nicon: "lucide:users", fallback: Users },
  settings: { nicon: "lucide:settings", fallback: Settings },
  download: { nicon: "lucide:download", fallback: Download },
  upload: { nicon: "lucide:upload", fallback: Upload },
  languages: { nicon: "lucide:languages", fallback: Languages },
  sun: { nicon: "lucide:sun", fallback: Sun },
  moon: { nicon: "lucide:moon", fallback: Moon },
  logout: { nicon: "lucide:log-out", fallback: LogOut },
  mail: { nicon: "lucide:mail", fallback: Mail },
  bell: { nicon: "lucide:bell", fallback: Bell },
  chat: { nicon: "lucide:message-circle", fallback: MessageCircle },
  clipboard: { nicon: "lucide:clipboard-list", fallback: ClipboardList },
  flag: { nicon: "lucide:flag", fallback: Flag },
  history: { nicon: "lucide:history", fallback: History },
  radio: { nicon: "lucide:radio", fallback: Radio },
  results: { nicon: "lucide:list-checks", fallback: ListChecks },
  megaphone: { nicon: "lucide:megaphone", fallback: Megaphone },
  inbox: { nicon: "lucide:inbox", fallback: Inbox },
  alert: { nicon: "lucide:triangle-alert", fallback: TriangleAlert },
  database: { nicon: "lucide:database-zap", fallback: DatabaseZap },
  target: { nicon: "lucide:target", fallback: Target },
  zap: { nicon: "lucide:zap", fallback: Zap },
  star: { nicon: "lucide:star", fallback: Star },
  award: { nicon: "lucide:award", fallback: Award },
  timer: { nicon: "lucide:timer", fallback: Timer },
  mapPin: { nicon: "lucide:map-pin", fallback: MapPin },
  phone: { nicon: "lucide:phone", fallback: Phone },
  search: { nicon: "lucide:search", fallback: Search },
  plus: { nicon: "lucide:plus", fallback: Plus },
  check: { nicon: "lucide:check", fallback: Check },
  arrowRight: { nicon: "lucide:arrow-right", fallback: ArrowRight },
  eye: { nicon: "lucide:eye", fallback: Eye },
  pencil: { nicon: "lucide:pencil", fallback: Pencil },
  trash: { nicon: "lucide:trash-2", fallback: Trash2 },
  save: { nicon: "lucide:save", fallback: Save },
  image: { nicon: "lucide:image", fallback: ImageIcon },
  lock: { nicon: "lucide:lock", fallback: Lock },
  smartphone: { nicon: "lucide:smartphone", fallback: Smartphone },
  monitor: { nicon: "lucide:monitor", fallback: Monitor },
  arrowLeft: { nicon: "lucide:arrow-left", fallback: ArrowLeft },
  clock: { nicon: "lucide:clock", fallback: Clock },
  reply: { nicon: "lucide:reply", fallback: Reply },
  send: { nicon: "lucide:send", fallback: Send },
  sendHorizontal: { nicon: "lucide:send-horizontal", fallback: SendHorizontal },
  wifiOff: { nicon: "lucide:wifi-off", fallback: WifiOff },
  keyRound: { nicon: "lucide:key-round", fallback: KeyRound },
  checkCheck: { nicon: "lucide:check-check", fallback: CheckCheck },
  crown: { nicon: "lucide:crown", fallback: Crown },
  hash: { nicon: "lucide:hash", fallback: Hash },
  link2: { nicon: "lucide:link-2", fallback: Link2 },
  eyeOff: { nicon: "lucide:eye-off", fallback: EyeOff },
  compass: { nicon: "lucide:compass", fallback: Compass },
} satisfies Record<string, { nicon: string; fallback: LucideIcon }>;

export type RplIconName = keyof typeof ICONS;

export default function RplIcon({
  name,
  size = 20,
  className,
}: {
  name: RplIconName;
  size?: number;
  className?: string;
}) {
  const icon = ICONS[name];
  const Fallback = icon.fallback;
  return (
    <NIcon
      name={icon.nicon}
      size={size}
      className={className ? `rpl-icon ${className}` : "rpl-icon"}
      fallback={<Fallback size={size} aria-hidden />}
    />
  );
}
