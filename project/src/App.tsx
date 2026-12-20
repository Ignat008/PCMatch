import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  CircuitBoard,
  Cpu,
  FileCheck2,
  Layers3,
  Menu,
  Monitor,
  Search,
  X,
} from 'lucide-react';
import { gpuParts, cpuParts, motherboardParts } from './data/parts';
import {
  fetchRozetkaModelPrice,
  getCachedRozetkaPrices,
  type RozetkaCatalogItem,
  type RozetkaPrice,
  type RozetkaPriceResult,
} from './services/rozetkaPrices';

type Screen = 'home' | 'picker' | 'result' | 'saved';
type ComponentKind = 'cpu' | 'gpu' | 'motherboard';

type ComponentOption = {
  id: string;
  name: string;
  shortName: string;
  price: number;
  socket: string;
  memory: string;
  pcie: string;
  detail: string;
  brand: string;
  tdp: number;
  ramType: string;
  estimated: boolean;
  needsBiosCheck?: boolean;
  cores?: string;
  year?: number;
  vram?: string;
};

type CompatibilitySeverity = 'error' | 'warning' | 'info' | 'success';

type CompatibilityNotice = {
  id: string;
  severity: CompatibilitySeverity;
  title: string;
  summary: string;
  what: string;
  why: string;
  impact: string;
  fix: string;
};

type CompatibilityResult = {
  socketCompatible: boolean;
  memoryCompatible: boolean;
  isCompatible: boolean;
  status: 'error' | 'warning' | 'success';
  cpuGpuTdp: number;
  recommendedPsu: number;
  notices: CompatibilityNotice[];
};

type SelectedComponents = Record<ComponentKind, string>;

type SavedBuild = {
  components: SelectedComponents;
  total: number;
  savedAt: string;
};

const componentLabels: Record<ComponentKind, string> = {
  cpu: 'Процесор',
  gpu: 'Відеокарта',
  motherboard: 'Материнська плата',
};

const componentOptions: Record<ComponentKind, ComponentOption[]> = {
  cpu: cpuParts.map((item) => ({
    id: item.id,
    name: item.name,
    shortName: item.shortName,
    price: item.priceUah,
    socket: item.socket,
    memory: item.ramType,
    pcie: item.pcie,
    detail: `${item.socket} · ${item.cores}`,
    brand: item.brand,
    tdp: item.tdp,
    ramType: item.ramType,
    estimated: item.estimated,
    needsBiosCheck: item.needsBiosCheck,
    cores: item.cores,
  })),
  gpu: gpuParts.map((item) => ({
    id: item.id,
    name: item.name,
    shortName: item.shortName,
    price: item.priceUah,
    socket: '—',
    memory: item.vram,
    pcie: item.pcie,
    detail: `${item.year} · ${item.pcie} · ${item.vram}${item.estimated ? ' · орієнтовна ціна' : ''}`,
    brand: item.brand,
    tdp: item.tdp,
    ramType: '—',
    estimated: item.estimated,
    year: item.year,
    vram: item.vram,
  })),
  motherboard: motherboardParts.map((item) => ({
    id: item.id,
    name: item.name,
    shortName: item.shortName,
    price: item.priceUah,
    socket: item.socket,
    memory: item.ramType,
    pcie: item.pcieGen,
    detail: `${item.socket} · ${item.ramType} · ${item.formFactor}${item.estimated ? ' · орієнтовна ціна' : ''}`,
    brand: item.brand,
    tdp: 0,
    ramType: item.ramType,
    estimated: item.estimated,
  })),
};

const defaultSelection: SelectedComponents = {
  cpu: 'ryzen-5600',
  gpu: 'rtx-4060',
  motherboard: 'b550m',
};

const formatPrice = (price: number): string => `${new Intl.NumberFormat('uk-UA').format(price)} ₴`;
const formatPriceUpdate = (value: RozetkaPrice | undefined, status: RozetkaPriceResult): string => {
  if (value) {
    const date = new Date(value.updatedAt).toLocaleDateString('uk-UA', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const source = value.source ?? 'Rozetka';
    const offers = value.count ? ` · ${value.count} пропозицій` : '';
    return `${source} · Оновлено: ${date}${offers}`;
  }
  return status.status === 'fallback'
    ? 'Rozetka · fallback: остання ціна каталогу'
    : 'Rozetka · очікується оновлення';
};

const getPcieGeneration = (pcie: string): number =>
  Number(pcie.match(/PCIe\s+(\d+(?:\.\d+)?)/)?.[1] ?? 0);

const getComponent = (kind: ComponentKind, id: string): ComponentOption =>
  componentOptions[kind].find((option: ComponentOption) => option.id === id) ?? componentOptions[kind][0];

function checkCompatibility(cpu: ComponentOption, gpu: ComponentOption, mobo: ComponentOption): CompatibilityResult {
  const socketCompatible = cpu.socket === mobo.socket;
  const memoryCompatible = cpu.ramType === 'DDR4/DDR5'
    ? ['DDR4', 'DDR5', 'DDR4/DDR5'].includes(mobo.ramType)
    : cpu.ramType === mobo.ramType;
  const isCompatible = socketCompatible && memoryCompatible;
  const cpuGpuTdp = cpu.tdp + gpu.tdp;
  const recommendedPsu = Math.max(550, Math.ceil((cpuGpuTdp * 1.3 + 150) / 50) * 50);
  const notices: CompatibilityNotice[] = [];

  if (!socketCompatible) {
    notices.push({
      id: 'socket',
      severity: 'error',
      title: 'Несумісний сокет процесора й плати',
      summary: `${cpu.name} (${cpu.socket}) не підходить до ${mobo.name} (${mobo.socket}).`,
      what: `Процесор ${cpu.name} має сокет ${cpu.socket}, а материнська плата ${mobo.name} — ${mobo.socket}.`,
      why: 'У різних сокетів відрізняються кількість і розташування контактів та конструкція роз’єму. Це не просто різні назви: контакти процесора мають точно збігатися з контактами плати.',
      impact: 'Процесор фізично не встановиться. Якщо силоміць втиснути його, можна погнути контакти або пошкодити процесор і плату.',
      fix: `Оберіть материнську плату із сокетом ${cpu.socket} або замініть процесор на модель, сумісну із сокетом ${mobo.socket}. Не намагайтеся встановлювати процесор силою.`,
    });
  }

  if (!memoryCompatible) {
    notices.push({
      id: 'memory',
      severity: 'error',
      title: 'Несумісний стандарт оперативної пам’яті',
      summary: `Процесорна платформа: ${cpu.ramType}; слоти ${mobo.name}: ${mobo.ramType}.`,
      what: `Для процесора ${cpu.name} вказано стандарт ${cpu.ramType}, а материнська плата ${mobo.name} має слоти ${mobo.ramType}.`,
      why: 'DDR4 і DDR5 відрізняються напругою живлення, електричною схемою та розташуванням ключа (вирізу) на модулі. Плата має слоти й контролер лише для свого стандарту.',
      impact: 'Модуль іншого стандарту не стане у слот належним чином; навіть за спроби силового встановлення збірка не запуститься, а слот або модуль можна пошкодити.',
      fix: `Замініть плату на модель із підтримкою ${cpu.ramType}. Перед купівлею перевірте саме тип слотів пам’яті в характеристиках плати — DDR4 та DDR5 не взаємозамінні.`,
    });
  }

  const gpuPcieGeneration = getPcieGeneration(gpu.pcie);
  const moboPcieGeneration = getPcieGeneration(mobo.pcie);
  if (gpuPcieGeneration > 0 && moboPcieGeneration > 0 && gpuPcieGeneration !== moboPcieGeneration) {
    const negotiatedGeneration = Math.min(gpuPcieGeneration, moboPcieGeneration);
    const boardLimitsLink = moboPcieGeneration < gpuPcieGeneration;
    notices.push({
      id: 'pcie',
      severity: 'warning',
      title: 'Різні версії PCIe',
      summary: `${gpu.name}: ${gpu.pcie}; ${mobo.name}: ${mobo.pcie}.`,
      what: `Відеокарта ${gpu.name} підтримує ${gpu.pcie}, а слот на платі ${mobo.name} — ${mobo.pcie}.`,
      why: `PCIe має зворотну сумісність: відеокарта та слот узгодять спільну версію ${negotiatedGeneration.toFixed(1)}. ${boardLimitsLink ? 'У цьому випадку старіша версія слота плати зменшує доступну пропускну здатність.' : 'У цьому випадку швидкість обмежена версією PCIe самої відеокарти.'}`,
      impact: `${boardLimitsLink ? 'Карта працюватиме, але у вимогливих сценаріях можлива невелика втрата FPS.' : 'Різниця поколінь не створює проблеми: карта працюватиме на своїй версії PCIe.'} Ефект може бути помітнішим у відеокарт із лініями x4/x8 або коли через малий обсяг VRAM дані частіше передаються через PCIe; ширина лінка цієї моделі в каталозі не вказана.`,
      fix: boardLimitsLink
        ? `Збірку можна залишити без змін. Якщо потрібна максимальна пропускна здатність, перевірте в характеристиках плати слот для відеокарти ${mobo.pcie}; заміну плати розглядайте лише якщо тести показують відчутну втрату.`
        : 'Нічого замінювати не потрібно: старіша версія відеокарти нормально працюватиме в новішому PCIe-слоті.',
    });
  }

  if (isCompatible && cpu.needsBiosCheck) {
    notices.push({
      id: 'bios',
      severity: 'warning',
      title: 'Перевірте підтримку процесора у BIOS',
      summary: `Для ${cpu.name} потрібна перевірка версії BIOS на платі ${mobo.name}.`,
      what: `Сокет і тип пам’яті сумісні, але процесор ${cpu.name} позначений у каталозі прапорцем needsBiosCheck. Точна версія BIOS плати ${mobo.name} тут не задана.`,
      why: 'BIOS ініціалізує процесор під час запуску. Якщо встановлена прошивка старша за підтримку цієї моделі CPU, плата може не розпізнати його, хоча сокет і пам’ять підходять.',
      impact: 'Комп’ютер може не пройти початковий запуск (POST): вентилятори іноді обертаються, але зображення на екрані немає. Це ризик, а не підтвердження, що саме ця плата потребує оновлення.',
      fix: `До купівлі попросіть продавця підтвердити, що плата ${mobo.name} має BIOS із підтримкою ${cpu.name}, або звірте CPU Support List і мінімальну версію BIOS на сайті виробника. Для оновлення без старого процесора шукайте BIOS Flashback.`,
    });
  }

  const cpuCores = Number(cpu.cores?.match(/\d+/)?.[0] ?? 0);
  const gpuToCpuPriceRatio = gpu.price / cpu.price;
  const cpuToGpuPriceRatio = cpu.price / gpu.price;
  if (gpuToCpuPriceRatio >= 3 || cpuToGpuPriceRatio >= 3) {
    const gpuIsPricier = gpuToCpuPriceRatio >= 3;
    const ratio = Math.round(gpuIsPricier ? gpuToCpuPriceRatio : cpuToGpuPriceRatio);
    notices.push({
      id: 'balance',
      severity: 'info',
      title: 'Перевірте баланс процесора й відеокарти',
      summary: `${gpuIsPricier ? gpu.shortName : cpu.shortName} дорожча приблизно у ${ratio} разів за іншу деталь.`,
      what: `Ціна CPU ${cpu.shortName} — ${formatPrice(cpu.price)}, GPU ${gpu.shortName} — ${formatPrice(gpu.price)}. У процесора ${cpu.cores ?? 'невідома кількість ядер'}. Ціна — лише приблизний індикатор класу, не результат тесту продуктивності.`,
      why: gpuIsPricier
        ? `Відеокарта значно дорожча за процесор${cpuCores > 0 && cpuCores <= 4 ? `, а процесор має лише ${cpuCores} ядра` : ''}. У грі з високою частотою кадрів або важкими для CPU розрахунками процесор може не встигати подавати дані відеокарті.`
        : 'Процесор значно дорожчий за відеокарту. У більшості ігор із високою роздільністю чи якістю графіки саме відеокарта може першою досягти межі продуктивності.',
      impact: gpuIsPricier
        ? 'У CPU-залежних іграх можливі нижчий за очікуваний FPS і нерівномірність кадрів; у вищій роздільності обмеження може перейти до відеокарти. Без незалежних тестів саме цієї пари точний bottleneck визначити не можна.'
        : 'У графічно важких іграх FPS може обмежувати відеокарта, а запас потужності процесора залишатиметься невикористаним. Для робочих задач результат залежить від конкретної програми.',
      fix: gpuIsPricier
        ? `Перевірте тести саме цієї пари для вашої роздільності та цільового FPS. Якщо підтвердиться обмеження CPU, перерозподіліть частину бюджету на процесор із більшою продуктивністю та тим самим сокетом ${cpu.socket}.`
        : `Якщо збірка переважно для ігор, перевірте бенчмарки у вашій роздільності та розгляньте потужнішу відеокарту з підтримкою PCIe ${mobo.pcie}; якщо для CPU-важких задач, залиште конфігурацію як є.`,
    });
  }

  notices.push({
    id: 'power',
    severity: 'info',
    title: 'Потужність блока живлення',
    summary: `TDP процесора й відеокарти: ${cpu.tdp} Вт + ${gpu.tdp} Вт = ${cpuGpuTdp} Вт. Рекомендація: БЖ від ${recommendedPsu} Вт.`,
    what: `TDP ${cpu.name} — ${cpu.tdp} Вт, TDP ${gpu.name} — ${gpu.tdp} Вт; разом ${cpuGpuTdp} Вт. Для запасу враховано ще приблизно 150 Вт на решту системи та резерв під навантаження.`,
    why: 'TDP — орієнтир тепловиділення, а не точна межа споживання. Під час ігор відеокарта може короткочасно брати більше енергії (power spikes), тому БЖ «впритул» має менший запас стабільності.',
    impact: `Занадто слабкий блок живлення може вимикати ПК або спрацьовувати захистом під піковим навантаженням. Розрахунковий мінімум для цієї збірки — ${recommendedPsu} Вт.`,
    fix: `Оберіть якісний БЖ від ${recommendedPsu} Вт і перевірте потрібні кабелі живлення відеокарти. Це орієнтовна рекомендація за TDP; точні вимоги виробника GPU та CPU мають пріоритет.`,
  });

  const hasError = notices.some((notice) => notice.severity === 'error');
  const hasWarning = notices.some((notice) => notice.severity === 'warning');
  if (!hasError && !hasWarning) {
    notices.unshift({
      id: 'compatible',
      severity: 'success',
      title: 'Критичних конфліктів не знайдено',
      summary: 'Сокет і стандарт пам’яті процесора відповідають материнській платі.',
      what: `Процесор ${cpu.name} (${cpu.socket}, ${cpu.ramType}) підходить до плати ${mobo.name} (${mobo.socket}, ${mobo.ramType}).`,
      why: 'Сокет процесора збігається з роз’ємом плати, а стандарт пам’яті підтримується цією платформою.',
      impact: 'За цими характеристиками процесор можна встановити в плату, а система має пройти початкову ініціалізацію.',
      fix: 'Для цієї перевірки заміна не потрібна. Перед купівлею все одно звірте точну модель і ревізію плати зі списком підтримки виробника.',
    });
  }

  return {
    socketCompatible,
    memoryCompatible,
    isCompatible,
    status: hasError ? 'error' : hasWarning ? 'warning' : 'success',
    cpuGpuTdp,
    recommendedPsu,
    notices,
  };
}

const readSavedBuild = (): SavedBuild | null => {
  try {
    const rawValue = window.localStorage.getItem('pcmatch-build');
    if (!rawValue) return null;
    const parsedValue = JSON.parse(rawValue) as SavedBuild;
    if (!parsedValue.components || typeof parsedValue.total !== 'number') return null;
    return parsedValue;
  } catch {
    return null;
  }
};

function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [savedBuild, setSavedBuild] = useState<SavedBuild | null>(() => readSavedBuild());
  const [selected, setSelected] = useState<SelectedComponents>(() => readSavedBuild()?.components ?? defaultSelection);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [rozetkaPrices, setRozetkaPrices] = useState<Record<string, RozetkaPrice>>(() => getCachedRozetkaPrices());
  const [rozetkaStatus, setRozetkaStatus] = useState<RozetkaPriceResult>({
    prices: getCachedRozetkaPrices(),
    status: Object.keys(getCachedRozetkaPrices()).length > 0 ? 'fallback' : 'fallback',
    message: Object.keys(getCachedRozetkaPrices()).length > 0
      ? 'Показано останню збережену ціну.'
      : 'Ціна з поточного каталогу. Очікується оновлення Rozetka.',
  });

  useEffect(() => {
    let active = true;
    const selectedItems: RozetkaCatalogItem[] = [
      { kind: 'cpu', ...cpuParts.find((item) => item.id === selected.cpu)! },
      { kind: 'gpu', ...gpuParts.find((item) => item.id === selected.gpu)! },
      { kind: 'motherboard', ...motherboardParts.find((item) => item.id === selected.motherboard)! },
    ];
    Promise.all(selectedItems.map((item) => fetchRozetkaModelPrice(item.kind, item))).then((results) => {
      if (!active) return;
      const prices = results.reduce((all, result) => ({ ...all, ...result.prices }), rozetkaPrices);
      setRozetkaPrices(prices);
      setRozetkaStatus(results.find((result) => result.status === 'live') ?? results[0]);
    }).catch(() => {
      if (!active) return;
      setRozetkaStatus({
        prices: rozetkaPrices,
        status: 'fallback',
        message: 'Ціна недоступна: запит до Rozetka не вдався. Показано останню збережену ціну.',
      });
    });
    return () => {
      active = false;
    };
  }, [selected.cpu, selected.gpu, selected.motherboard]);

  const getLiveComponent = (kind: ComponentKind, id: string): ComponentOption => {
    const option = getComponent(kind, id);
    const live = rozetkaPrices[`${kind}:${id}`];
    return live ? { ...option, price: live.value } : option;
  };
  const selectedItems: Record<ComponentKind, ComponentOption> = {
    cpu: getLiveComponent('cpu', selected.cpu),
    gpu: getLiveComponent('gpu', selected.gpu),
    motherboard: getLiveComponent('motherboard', selected.motherboard),
  };
  const total = selectedItems.cpu.price + selectedItems.gpu.price + selectedItems.motherboard.price;
  const compatibility = checkCompatibility(
    selectedItems.cpu,
    selectedItems.gpu,
    selectedItems.motherboard,
  );

  const navigate = (nextScreen: Screen): void => {
    setScreen(nextScreen);
    setMenuOpen(false);
    setSavedNotice(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateSelection = (kind: ComponentKind, id: string): void => {
    setSelected((current) => ({ ...current, [kind]: id }));
    setSavedNotice(false);
  };

  const saveBuild = (): void => {
    const nextSavedBuild: SavedBuild = { components: selected, total, savedAt: new Date().toISOString() };
    window.localStorage.setItem('pcmatch-build', JSON.stringify(nextSavedBuild));
    setSavedBuild(nextSavedBuild);
    setSavedNotice(true);
  };

  const resetSelection = (): void => {
    setSelected(defaultSelection);
    setSavedNotice(false);
  };

  const openSavedBuild = (): void => {
    if (!savedBuild) return;
    setSelected(savedBuild.components);
    navigate('result');
  };

  return (
    <div className="app-shell">
      <Header screen={screen} menuOpen={menuOpen} onMenuToggle={() => setMenuOpen((current) => !current)} onNavigate={navigate} />
      <main>
        {screen === 'home' && <HomePage onStart={() => navigate('picker')} />}
        {screen === 'picker' && <PickerPage selected={selected} rozetkaPrices={rozetkaPrices} rozetkaStatus={rozetkaStatus} onChange={updateSelection} onContinue={() => navigate('result')} onBack={() => navigate('home')} onReset={resetSelection} />}
        {screen === 'result' && <ResultPage selectedItems={selectedItems} total={total} compatibility={compatibility} savedNotice={savedNotice} onBack={() => navigate('picker')} onSave={saveBuild} />}
        {screen === 'saved' && <SavedPage savedBuild={savedBuild} isCompatible={compatibility.isCompatible} onOpen={openSavedBuild} onNew={() => { resetSelection(); navigate('picker'); }} />}
      </main>
      <Footer />
    </div>
  );
}

type HeaderProps = { screen: Screen; menuOpen: boolean; onMenuToggle: () => void; onNavigate: (screen: Screen) => void };

function Header({ screen, menuOpen, onMenuToggle, onNavigate }: HeaderProps) {
  const comparisonActive = screen === 'picker' || screen === 'result';
  return (
    <header className="site-header">
      <div className="content-width header-inner">
        <button className="brand-button" onClick={() => onNavigate('home')} aria-label="На головну">
          <span className="brand-mark"><Check size={19} strokeWidth={3} /></span>
          <span className="brand-name">PCMatch</span>
        </button>
        <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`}>
          <button className={screen === 'home' ? 'active' : ''} onClick={() => onNavigate('home')}>Головна</button>
          <button className={comparisonActive ? 'active' : ''} onClick={() => onNavigate('picker')}>Порівняння</button>
          <button className={screen === 'saved' ? 'active' : ''} onClick={() => onNavigate('saved')}>Збережені збірки</button>
        </nav>
        <button className="menu-button" onClick={onMenuToggle} aria-label={menuOpen ? 'Закрити меню' : 'Відкрити меню'}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
    </header>
  );
}

function LogoIcon() {
  return <span className="brand-mark"><Check size={19} strokeWidth={3} /></span>;
}

function HomePage({ onStart }: { onStart: () => void }) {
  return (
    <div className="page home-page">
      <section className="hero-section content-width">
        <div className="hero-copy">
          <span className="blue-pill">КОНСТРУКТОР ПК</span>
          <h1>Порівняй деталі<br />та перевір<br />сумісність</h1>
          <p>Обери процесор, відеокарту й материнську плату. Дізнайся, чи вони працюватимуть разом і скільки коштує збірка.</p>
          <button className="primary-button" onClick={onStart}>Обрати деталі <ArrowRight size={18} /></button>
        </div>
        <HardwareIllustration />
      </section>
      <section className="steps-strip content-width">
        <Step number="01" title="Обери деталі" text="CPU, GPU та материнська плата" />
        <Step number="02" title="Перевір сумісність" text="Сокет, пам’ять та PCIe" />
        <Step number="03" title="Збережи збірку" text="Характеристики й підсумкова ціна" />
      </section>
    </div>
  );
}

function HardwareIllustration() {
  return <div className="hardware-visual"><img src={`${import.meta.env.BASE_URL}image.png`} alt="Деталізована схема материнської плати та відеокарти" /></div>;
}

type StepProps = { number: string; title: string; text: string };
function Step({ number, title, text }: StepProps) {
  return <div className="step-item"><span className="step-number">{number}</span><div><strong>{title}</strong><span>{text}</span></div></div>;
}

type PickerPageProps = {
  selected: SelectedComponents;
  rozetkaPrices: Record<string, RozetkaPrice>;
  rozetkaStatus: RozetkaPriceResult;
  onChange: (kind: ComponentKind, id: string) => void;
  onContinue: () => void;
  onBack: () => void;
  onReset: () => void;
};

type CompareSelection = { kind: ComponentKind | null; ids: string[] };

const getCpuScore = (option: ComponentOption): number => {
  const cores = Number(option.cores?.match(/\d+/)?.[0] ?? 0);
  const socketRank = { AM4: 1, AM5: 4, LGA1200: 1, LGA1700: 3, LGA1851: 5 }[option.socket] ?? 1;
  return cores * 10 + option.tdp + socketRank * 12;
};

const getGpuScore = (option: ComponentOption): number =>
  option.tdp + option.price / 250 + (parseFloat(option.memory.match(/\d+/)?.[0] ?? '0') * 2);

const getMotherboardScore = (option: ComponentOption): number => {
  const pcie = getPcieGeneration(option.pcie);
  const ramScore = option.memory.includes('DDR5') ? 25 : option.memory === 'DDR4/DDR5' ? 18 : 10;
  const socketScore = { AM4: 12, AM5: 25, LGA1200: 14, LGA1700: 20, LGA1851: 28 }[option.socket] ?? 10;
  const formScore = option.detail.includes('ATX') ? 12 : 8;
  return pcie * 12 + ramScore + socketScore + formScore;
};

const formatPowerDifference = (first: ComponentOption, second: ComponentOption, kind: ComponentKind): { text: string; winner: ComponentOption } => {
  const firstScore = kind === 'cpu' ? getCpuScore(first) : kind === 'gpu' ? getGpuScore(first) : getMotherboardScore(first);
  const secondScore = kind === 'cpu' ? getCpuScore(second) : kind === 'gpu' ? getGpuScore(second) : getMotherboardScore(second);
  if (firstScore === secondScore) return { text: 'Моделі приблизно рівні за показником — 0%', winner: first.price <= second.price ? first : second };
  const winner = firstScore > secondScore ? first : second;
  const weaker = winner === first ? secondScore : firstScore;
  const percent = Math.round(((Math.max(firstScore, secondScore) - weaker) / weaker) * 100);
  const label = kind === 'motherboard' ? 'кращий за оснащенням' : 'потужніший';
  return {
    text: `${winner.shortName} — на ${percent}% ${label} за ${winner === first ? second.shortName : first.shortName}`,
    winner,
  };
};

function PickerPage({ selected, rozetkaPrices, rozetkaStatus, onChange, onContinue, onBack, onReset }: PickerPageProps) {
  const [search, setSearch] = useState<string>('');
  const [socket, setSocket] = useState<string>('all');
  const [brand, setBrand] = useState<string>('all');
  const [compatibleOnly, setCompatibleOnly] = useState<boolean>(false);
  const [compareSelection, setCompareSelection] = useState<CompareSelection>({ kind: null, ids: [] });
  const [compareMessage, setCompareMessage] = useState<string>('');
  const kinds: ComponentKind[] = ['cpu', 'gpu', 'motherboard'];
  const selectedCpu = getComponent('cpu', selected.cpu);
  const selectedMotherboard = getComponent('motherboard', selected.motherboard);
  const filteredOptions = (kind: ComponentKind): ComponentOption[] => {
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    return componentOptions[kind].filter((option) => {
      const normalizedName = option.name.trim().toLowerCase();
      if (seenIds.has(option.id) || seenNames.has(normalizedName)) return false;
      seenIds.add(option.id);
      seenNames.add(normalizedName);
      const searchMatch = `${componentLabels[kind]} ${option.name} ${option.detail}`.toLowerCase().includes(search.trim().toLowerCase());
      const brandMatch = brand === 'all' || option.brand === brand;
      const socketMatch = socket === 'all' || option.socket === socket || option.socket === '—';
      let compatibilityMatch = true;
      if (compatibleOnly) {
        if (kind === 'cpu') compatibilityMatch = option.socket === selectedMotherboard.socket;
        if (kind === 'motherboard') compatibilityMatch = option.socket === selectedCpu.socket;
      }
      return searchMatch && brandMatch && socketMatch && compatibilityMatch;
    });
  };
  const visibleKinds = kinds.filter((kind) => filteredOptions(kind).length > 0);
  const toggleCompare = (kind: ComponentKind, id: string) => {
    setCompareSelection((current) => {
      if (current.kind && current.kind !== kind) {
        setCompareMessage('Обирайте позиції лише однієї категорії.');
        return current;
      }
      if (current.ids.includes(id)) {
        setCompareMessage('');
        const ids = current.ids.filter((itemId) => itemId !== id);
        return { kind: ids.length === 0 ? null : kind, ids };
      }
      if (current.ids.length >= 2) {
        setCompareMessage('Можна порівнювати рівно 2 позиції.');
        return current;
      }
      setCompareMessage('');
      return { kind, ids: [...current.ids, id] };
    });
  };
  const resetPicker = () => {
    setCompareSelection({ kind: null, ids: [] });
    setCompareMessage('');
    onReset();
  };
  const comparedOptions = compareSelection.kind
    ? compareSelection.ids.map((id) => componentOptions[compareSelection.kind as ComponentKind].find((option) => option.id === id)).filter((option): option is ComponentOption => Boolean(option))
    : [];
  return (
    <div className="page inner-page">
      <section className="content-width page-intro picker-intro">
        <span className="blue-pill">КРОК 01 / 02</span>
        <h1>Обери комплектуючі</h1>
        <p>Додай процесор, відеокарту та материнську плату, щоб перевірити їхню сумісність.</p>
      </section>
      <div className="content-width toolbar">
        <label className="search-box"><Search size={20} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Пошук комплектуючих" /></label>
        <label className="filter-select"><select value={brand} onChange={(event) => setBrand(event.target.value)}><option value="all">Бренд: всі</option><option value="NVIDIA">NVIDIA</option><option value="AMD">AMD</option><option value="Intel">Intel</option></select><ChevronDown size={16} /></label>
        <label className="filter-select"><select value={socket} onChange={(event) => setSocket(event.target.value)}><option value="all">Сокет: всі</option><option value="AM4">AM4</option><option value="AM5">AM5</option><option value="LGA1200">LGA1200</option><option value="LGA1700">LGA1700</option><option value="LGA1851">LGA1851</option></select><ChevronDown size={16} /></label>
        <label className="compatibility-toggle"><input type="checkbox" checked={compatibleOnly} onChange={(event) => setCompatibleOnly(event.target.checked)} /><span>Лише сумісні з обраною деталлю</span></label>
      </div>
      <div className="content-width component-grid">
        {visibleKinds.map((kind: ComponentKind) => <ComponentCard key={kind} kind={kind} selectedId={selected[kind]} choices={filteredOptions(kind)} rozetkaPrices={rozetkaPrices} rozetkaStatus={rozetkaStatus} onChange={onChange} compareIds={compareSelection.ids} onToggleCompare={toggleCompare} />)}
        {visibleKinds.length === 0 && <div className="empty-filter">За цими фільтрами комплектуючих не знайдено. Спробуйте змінити запит.</div>}
      </div>
      {compareMessage && <div className="content-width compare-message" role="alert">{compareMessage}</div>}
      {comparedOptions.length > 0 && (
        <section className="content-width compare-panel">
          <h2>Порівняння {compareSelection.kind ? componentLabels[compareSelection.kind].toLowerCase() : ''}</h2>
          {comparedOptions.length === 2 ? (() => {
            const [first, second] = comparedOptions;
            const difference = formatPowerDifference(first, second, compareSelection.kind as ComponentKind);
            const cheaper = first.price <= second.price ? first : second;
            const valueText = difference.winner.price === cheaper.price
              ? `Це краща потужність/оснащення за нижчу ціну (${formatPrice(difference.winner.price)}).`
              : `Нижча ціна — ${cheaper.shortName} (${formatPrice(cheaper.price)}); орієнтуйтеся на співвідношення ціни та потреби.`;
            return (
              <>
                <div className="compare-grid">
                  {comparedOptions.map((option) => (
                    <div className="compare-option" key={option.id}>
                      <strong>{option.shortName}</strong>
                      <span>{option.detail}</span>
                      <b>{formatPrice(option.price)}</b>
                    </div>
                  ))}
                </div>
                <p className="compare-difference">{difference.text}</p>
                <p className="compare-recommendation"><b>Краще обрати: {difference.winner.shortName}</b> — {valueText}</p>
              </>
            );
          })() : <p className="compare-placeholder">Оберіть другу позицію тієї самої категорії.</p>}
        </section>
      )}
      <div className="content-width picker-footer"><span><CheckCircle2 size={17} /> Обрано 3 з 3 деталей</span><div><button className="text-button" onClick={resetPicker}>Скинути</button><button className="primary-button" onClick={onContinue}>Перевірити сумісність <ArrowRight size={18} /></button></div></div>
      <button className="back-under" onClick={onBack}><ArrowLeft size={16} /> Назад</button>
    </div>
  );
}

type ComponentCardProps = {
  kind: ComponentKind;
  selectedId: string;
  choices: ComponentOption[];
  rozetkaPrices: Record<string, RozetkaPrice>;
  rozetkaStatus: RozetkaPriceResult;
  onChange: (kind: ComponentKind, id: string) => void;
  compareIds: string[];
  onToggleCompare: (kind: ComponentKind, id: string) => void;
};
function ComponentCard({ kind, selectedId, choices, rozetkaPrices, rozetkaStatus, onChange, compareIds, onToggleCompare }: ComponentCardProps) {
  const option = choices.find((choice) => choice.id === selectedId) ?? choices[0] ?? getComponent(kind, selectedId);
  const liveOption = rozetkaPrices[`${kind}:${option.id}`];
  const displayOption = liveOption ? { ...option, price: liveOption.value } : option;
  const icon = kind === 'cpu' ? <Cpu size={20} /> : kind === 'gpu' ? <Monitor size={20} /> : <CircuitBoard size={20} />;
  const actionLabel = kind === 'motherboard' ? 'плату' : kind === 'cpu' ? 'CPU' : 'GPU';
  return (
    <article className="component-card">
      <div className="card-topline"><span className="component-icon">{icon}</span><span className="catalog-count">{choices.length} у каталозі</span></div>
      <label className="compare-check"><input type="checkbox" checked={compareIds.includes(option.id)} onChange={() => onToggleCompare(kind, option.id)} /> Додати до порівняння</label>
      <span className="component-type">{kind === 'motherboard' ? 'ПЛАТА' : kind.toUpperCase()}</span>
      <h2>{componentLabels[kind]}</h2>
      <strong className="component-name">{displayOption.shortName}</strong>
      <span className="component-detail">{displayOption.detail}</span>
      <div className="component-card-bottom">
        <div className="component-price-block">
          <strong className="component-price">{formatPrice(displayOption.price)}</strong>
          <small className="price-update">{formatPriceUpdate(liveOption, rozetkaStatus)}</small>
        </div>
        <label className="change-select"><select aria-label={`Змінити ${componentLabels[kind]}`} value={option.id} onChange={(event) => onChange(kind, event.target.value)}>{choices.map((choice: ComponentOption) => <option key={choice.id} value={choice.id}>{`Змінити ${actionLabel}: ${choice.shortName}`}</option>)}</select><ChevronDown size={16} /></label>
      </div>
    </article>
  );
}

type ResultPageProps = { selectedItems: Record<ComponentKind, ComponentOption>; total: number; compatibility: CompatibilityResult; savedNotice: boolean; onBack: () => void; onSave: () => void };
function ResultPage({ selectedItems, total, compatibility, savedNotice, onBack, onSave }: ResultPageProps) {
  const statusClass = compatibility.status === 'error'
    ? 'status-bad'
    : compatibility.status === 'warning'
      ? 'status-warning'
      : 'status-good';

  return (
    <div className="page inner-page">
      <section className="content-width page-intro result-page-intro"><span className="blue-pill">КРОК 02 / 02</span><h1>Результат порівняння</h1><p>Характеристики, сумісність і орієнтовна вартість деталей.</p></section>
      <div className="content-width result-layout">
        <div>
          <section className="comparison-card"><h2>Порівняння деталей</h2><div className="table-head"><span>Тип</span><span>Модель і характеристики</span><span>Ціна</span></div><ComparisonRow label="CPU" value={selectedItems.cpu.shortName} detail={`${selectedItems.cpu.socket} · ${selectedItems.cpu.detail}`} price={selectedItems.cpu.price} /><ComparisonRow label="GPU" value={selectedItems.gpu.shortName} detail={`${selectedItems.gpu.pcie} · ${selectedItems.gpu.memory} · TDP ${selectedItems.gpu.tdp} Вт`} price={selectedItems.gpu.price} /><ComparisonRow label="Плата" value={selectedItems.motherboard.shortName} detail={`${selectedItems.motherboard.socket} · ${selectedItems.motherboard.memory} · ${selectedItems.motherboard.pcie}`} price={selectedItems.motherboard.price} /></section>
          <section className="compatibility-card">
            <div className="compatibility-heading">
              <h2>Сумісність</h2>
              <span className={statusClass}>
                {compatibility.status === 'error'
                  ? <X size={15} />
                  : compatibility.status === 'warning'
                    ? <AlertTriangle size={15} />
                    : <Check size={15} />}
                {compatibility.status === 'error'
                  ? 'Критичний конфлікт'
                  : compatibility.status === 'warning'
                    ? 'Попередження'
                    : 'Сумісно'}
              </span>
            </div>
            <div className="compatibility-items">
              <CheckItem label={`Сокет · ${selectedItems.cpu.socket}`} good={compatibility.socketCompatible} />
              <CheckItem label={`Пам’ять · ${selectedItems.cpu.ramType} / ${selectedItems.motherboard.memory}`} good={compatibility.memoryCompatible} />
              <CheckItem label={`PCIe · ${selectedItems.gpu.pcie} ↔ ${selectedItems.motherboard.pcie}`} good />
              <CheckItem label={`CPU + GPU · ${compatibility.cpuGpuTdp} Вт TDP`} good />
            </div>
            <div className="compatibility-notices" aria-live="polite">
              {compatibility.notices.map((notice) => <CompatibilityNoticeCard key={notice.id} notice={notice} />)}
            </div>
          </section>
          <button className="outline-button" onClick={onBack}><ArrowLeft size={17} /> Змінити комплектуючі</button>
        </div>
        <aside className="budget-card"><span>Орієнтовна вартість</span><strong>{formatPrice(total)}</strong><p>3 комплектуючі · ціни наведено як приклад</p><button className="primary-button" onClick={onSave}><Bookmark size={17} /> Зберегти збірку</button>{savedNotice && <div className="save-alert"><CheckCircle2 size={16} /> Збірку збережено в браузері</div>}</aside>
      </div>
    </div>
  );
}

function CompatibilityNoticeCard({ notice }: { notice: CompatibilityNotice }) {
  const [expanded, setExpanded] = useState<boolean>(false);
  const detailsId = `compatibility-details-${notice.id}`;
  const Icon = notice.severity === 'error'
    ? X
    : notice.severity === 'warning'
      ? AlertTriangle
      : notice.severity === 'success'
        ? CheckCircle2
        : CircuitBoard;

  return (
    <article className={`compatibility-notice ${notice.severity}`}>
      <Icon className="compatibility-notice-icon" size={18} />
      <div className="compatibility-notice-content">
        <strong>{notice.title}</strong>
        <p className="compatibility-notice-summary">{notice.summary}</p>
        <button
          className="notice-toggle"
          type="button"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? 'Згорнути' : 'Показати детальний розбір'}
        </button>
        <div className="compatibility-notice-details" id={detailsId} hidden={!expanded}>
          <section><h3>Що саме не так</h3><p>{notice.what}</p></section>
          <section><h3>Чому так</h3><p>{notice.why}</p></section>
          <section><h3>Що буде на практиці</h3><p>{notice.impact}</p></section>
          <section><h3>Як виправити</h3><p>{notice.fix}</p></section>
        </div>
      </div>
    </article>
  );
}

type ComparisonRowProps = { label: string; value: string; detail: string; price: number };
function ComparisonRow({ label, value, detail, price }: ComparisonRowProps) {
  return <div className="comparison-row"><span className="row-type">{label}</span><div><strong>{value}</strong><span>{detail}</span></div><strong className="row-price">{formatPrice(price)}</strong></div>;
}

function CheckItem({ label, good }: { label: string; good: boolean }) {
  return <span className={good ? 'check-chip' : 'check-chip bad'}>{good ? <Check size={14} /> : <X size={14} />} {label}</span>;
}

type SavedPageProps = { savedBuild: SavedBuild | null; isCompatible: boolean; onOpen: () => void; onNew: () => void };
function SavedPage({ savedBuild, isCompatible, onOpen, onNew }: SavedPageProps) {
  const savedItems = savedBuild ? {
    cpu: getComponent('cpu', savedBuild.components.cpu),
    gpu: getComponent('gpu', savedBuild.components.gpu),
    motherboard: getComponent('motherboard', savedBuild.components.motherboard),
  } : null;
  return (
    <div className="page inner-page saved-page">
      <section className="content-width page-intro saved-intro"><span className="blue-pill">МОЇ ЗБІРКИ</span><h1>Збережені збірки</h1><p>Твої конфігурації, збережені в цьому браузері.</p></section>
      <div className="content-width saved-content">
        {savedBuild && savedItems ? <><div className="saved-success"><Check size={18} /> Збірку збережено в цьому браузері</div><p className="saved-count">Усього: 1 збірка</p><article className="build-card"><div className="build-card-heading"><div className="build-title"><span className="layers-icon"><Layers3 size={21} /></span><div><h2>Ігрова збірка 01</h2><span>3 комплектуючі</span></div></div><span className={isCompatible ? 'status-good' : 'status-bad'}>{isCompatible ? <Check size={14} /> : null}{isCompatible ? 'Сумісно' : 'Потрібна увага'}</span></div><div className="build-parts"><span><b>CPU</b> {savedItems.cpu.shortName}</span><span><b>GPU</b> {savedItems.gpu.shortName}</span><span><b>Плата</b> {savedItems.motherboard.shortName}</span></div><div className="build-card-footer"><strong>{formatPrice(savedBuild.total)}</strong><button className="outline-button" onClick={onOpen}>Переглянути збірку <ArrowRight size={16} /></button></div></article></> : <div className="empty-saved"><FileCheck2 size={32} /><h2>Ще немає збережених збірок</h2><p>Збери конфігурацію та збережи її, щоб повернутися до неї пізніше.</p></div>}
        <button className="outline-button new-build-button" onClick={onNew}><ArrowLeft size={17} /> Обрати інші деталі</button>
      </div>
    </div>
  );
}

function Footer() {
  return <footer className="site-footer"><div className="content-width footer-inner"><span><LogoIcon /> <b>PCMatch</b> <i>/</i> Конструктор ПК</span><span>Ціни в гривнях&nbsp; · &nbsp;Приклади для порівняння</span></div></footer>;
}

export default App;
