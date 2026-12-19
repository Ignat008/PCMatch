import { useState } from 'react';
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
  year?: number;
  vram?: string;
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

const getPcieGeneration = (pcie: string): number =>
  Number(pcie.match(/PCIe\s+(\d+(?:\.\d+)?)/)?.[1] ?? 0);

const getComponent = (kind: ComponentKind, id: string): ComponentOption =>
  componentOptions[kind].find((option: ComponentOption) => option.id === id) ?? componentOptions[kind][0];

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

  const selectedItems: Record<ComponentKind, ComponentOption> = {
    cpu: getComponent('cpu', selected.cpu),
    gpu: getComponent('gpu', selected.gpu),
    motherboard: getComponent('motherboard', selected.motherboard),
  };
  const total = selectedItems.cpu.price + selectedItems.gpu.price + selectedItems.motherboard.price;
  const socketCompatible = selectedItems.cpu.socket === selectedItems.motherboard.socket;
  const memoryCompatible = selectedItems.cpu.ramType === 'DDR4/DDR5'
    ? selectedItems.motherboard.ramType === 'DDR4' || selectedItems.motherboard.ramType === 'DDR5' || selectedItems.motherboard.ramType === 'DDR4/DDR5'
    : selectedItems.cpu.ramType === selectedItems.motherboard.ramType;
  const isCompatible = socketCompatible && memoryCompatible;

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
        {screen === 'picker' && <PickerPage selected={selected} onChange={updateSelection} onContinue={() => navigate('result')} onBack={() => navigate('home')} onReset={resetSelection} />}
        {screen === 'result' && <ResultPage selectedItems={selectedItems} total={total} isCompatible={isCompatible} checks={{ socketCompatible, memoryCompatible }} savedNotice={savedNotice} onBack={() => navigate('picker')} onSave={saveBuild} />}
        {screen === 'saved' && <SavedPage savedBuild={savedBuild} isCompatible={isCompatible} onOpen={openSavedBuild} onNew={() => { resetSelection(); navigate('picker'); }} />}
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

type PickerPageProps = { selected: SelectedComponents; onChange: (kind: ComponentKind, id: string) => void; onContinue: () => void; onBack: () => void; onReset: () => void };

function PickerPage({ selected, onChange, onContinue, onBack, onReset }: PickerPageProps) {
  const [search, setSearch] = useState<string>('');
  const [socket, setSocket] = useState<string>('all');
  const [brand, setBrand] = useState<string>('all');
  const [compatibleOnly, setCompatibleOnly] = useState<boolean>(false);
  const kinds: ComponentKind[] = ['cpu', 'gpu', 'motherboard'];
  const selectedCpu = getComponent('cpu', selected.cpu);
  const selectedMotherboard = getComponent('motherboard', selected.motherboard);
  const filteredOptions = (kind: ComponentKind): ComponentOption[] => componentOptions[kind].filter((option) => {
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
  const visibleKinds = kinds.filter((kind) => filteredOptions(kind).length > 0);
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
        <label className="filter-select"><select value={socket} onChange={(event) => setSocket(event.target.value)}><option value="all">Сокет: всі</option><option value="AM4">AM4</option><option value="AM5">AM5</option><option value="LGA1700">LGA1700</option><option value="LGA1851">LGA1851</option></select><ChevronDown size={16} /></label>
        <label className="compatibility-toggle"><input type="checkbox" checked={compatibleOnly} onChange={(event) => setCompatibleOnly(event.target.checked)} /><span>Лише сумісні з обраною деталлю</span></label>
      </div>
      <div className="content-width component-grid">
        {visibleKinds.map((kind: ComponentKind) => <ComponentCard key={kind} kind={kind} selectedId={selected[kind]} choices={filteredOptions(kind)} onChange={onChange} />)}
        {visibleKinds.length === 0 && <div className="empty-filter">За цими фільтрами комплектуючих не знайдено. Спробуйте змінити запит.</div>}
      </div>
      <div className="content-width picker-footer"><span><CheckCircle2 size={17} /> Обрано 3 з 3 деталей</span><div><button className="text-button" onClick={onReset}>Скинути</button><button className="primary-button" onClick={onContinue}>Перевірити сумісність <ArrowRight size={18} /></button></div></div>
      <button className="back-under" onClick={onBack}><ArrowLeft size={16} /> Назад</button>
    </div>
  );
}

type ComponentCardProps = { kind: ComponentKind; selectedId: string; choices: ComponentOption[]; onChange: (kind: ComponentKind, id: string) => void };
function ComponentCard({ kind, selectedId, choices, onChange }: ComponentCardProps) {
  const option = choices.find((choice) => choice.id === selectedId) ?? choices[0] ?? getComponent(kind, selectedId);
  const icon = kind === 'cpu' ? <Cpu size={20} /> : kind === 'gpu' ? <Monitor size={20} /> : <CircuitBoard size={20} />;
  const actionLabel = kind === 'motherboard' ? 'плату' : kind === 'cpu' ? 'CPU' : 'GPU';
  return (
    <article className="component-card">
      <div className="card-topline"><span className="component-icon">{icon}</span><span className="catalog-count">{choices.length} у каталозі</span></div>
      <span className="component-type">{kind === 'motherboard' ? 'ПЛАТА' : kind.toUpperCase()}</span>
      <h2>{componentLabels[kind]}</h2>
      <strong className="component-name">{option.shortName}</strong>
      <span className="component-detail">{option.detail}</span>
      <div className="component-card-bottom"><strong className="component-price">{formatPrice(option.price)}</strong><label className="change-select"><select aria-label={`Змінити ${componentLabels[kind]}`} value={option.id} onChange={(event) => onChange(kind, event.target.value)}>{choices.map((choice: ComponentOption) => <option key={choice.id} value={choice.id}>{`Змінити ${actionLabel}: ${choice.shortName}`}</option>)}</select><ChevronDown size={16} /></label></div>
    </article>
  );
}

type ResultPageProps = { selectedItems: Record<ComponentKind, ComponentOption>; total: number; isCompatible: boolean; checks: { socketCompatible: boolean; memoryCompatible: boolean }; savedNotice: boolean; onBack: () => void; onSave: () => void };
function ResultPage({ selectedItems, total, isCompatible, checks, savedNotice, onBack, onSave }: ResultPageProps) {
  const cpuGpuTdp = selectedItems.cpu.tdp + selectedItems.gpu.tdp;
  const recommendedPsu = Math.max(550, Math.ceil((cpuGpuTdp * 1.3 + 150) / 50) * 50);
  const pcieMismatch = selectedItems.gpu.pcie !== selectedItems.motherboard.pcie;
  const biosWarning = isCompatible && selectedItems.cpu.needsBiosCheck === true;
  const hasWarning = biosWarning || pcieMismatch;
  const notices: { tone: 'critical' | 'warning' | 'success'; title: string; message: string }[] = [];

  if (!checks.socketCompatible) {
    notices.push({
      tone: 'critical',
      title: 'Несумісний сокет',
      message: `У процесора сокет ${selectedItems.cpu.socket}, а в плати — ${selectedItems.motherboard.socket}. Процесор фізично не встановиться. Замініть процесор або плату на модель з відповідним сокетом.`,
    });
  }
  if (!checks.memoryCompatible) {
    notices.push({
      tone: 'critical',
      title: 'Несумісна оперативна пам’ять',
      message: `Процесор працює з ${selectedItems.cpu.ramType}, а плата підтримує ${selectedItems.motherboard.ramType}. Через різний стандарт пам’яті збірка не запрацює.`,
    });
  }
  if (biosWarning) {
    notices.push({
      tone: 'warning',
      title: 'Перевірте версію BIOS',
      message: `Сокет і пам’ять сумісні, але для процесора ${selectedItems.cpu.shortName} на деяких версіях BIOS плати ${selectedItems.motherboard.shortName} може знадобитися оновлення. Перевірте список підтримки процесорів виробника плати.`,
    });
  }
  if (pcieMismatch) {
    const sharedGeneration = Math.min(
      getPcieGeneration(selectedItems.gpu.pcie),
      getPcieGeneration(selectedItems.motherboard.pcie),
    );
    notices.push({
      tone: 'warning',
      title: 'Різні версії PCIe',
      message: `Відеокарта ${selectedItems.gpu.pcie}, плата ${selectedItems.motherboard.pcie}. Вони сумісні: з’єднання працюватиме на PCIe ${sharedGeneration.toFixed(1)}. Можлива невелика втрата продуктивності, особливо у бюджетних карт із вузькою шиною.`,
    });
  }
  if (notices.length === 0) {
    notices.push({
      tone: 'success',
      title: 'Усе сумісно',
      message: 'Процесор, пам’ять і відеокарта відповідають характеристикам материнської плати.',
    });
  }

  return (
    <div className="page inner-page">
      <section className="content-width page-intro result-page-intro"><span className="blue-pill">КРОК 02 / 02</span><h1>Результат порівняння</h1><p>Характеристики, сумісність і орієнтовна вартість деталей.</p></section>
      <div className="content-width result-layout">
        <div>
          <section className="comparison-card"><h2>Порівняння деталей</h2><div className="table-head"><span>Тип</span><span>Модель і характеристики</span><span>Ціна</span></div><ComparisonRow label="CPU" value={selectedItems.cpu.shortName} detail={`${selectedItems.cpu.socket} · ${selectedItems.cpu.detail}`} price={selectedItems.cpu.price} /><ComparisonRow label="GPU" value={selectedItems.gpu.shortName} detail={`${selectedItems.gpu.pcie} · ${selectedItems.gpu.memory} · TDP ${selectedItems.gpu.tdp} Вт`} price={selectedItems.gpu.price} /><ComparisonRow label="Плата" value={selectedItems.motherboard.shortName} detail={`${selectedItems.motherboard.socket} · ${selectedItems.motherboard.memory} · ${selectedItems.motherboard.pcie}`} price={selectedItems.motherboard.price} /></section>
          <section className="compatibility-card">
            <div className="compatibility-heading">
              <h2>Сумісність</h2>
              <span className={!isCompatible ? 'status-bad' : hasWarning ? 'status-warning' : 'status-good'}>
                {!isCompatible ? <X size={15} /> : hasWarning ? <AlertTriangle size={15} /> : <Check size={15} />}
                {!isCompatible ? 'Несумісно' : hasWarning ? 'Попередження' : 'Сумісно'}
              </span>
            </div>
            <div className="compatibility-items">
              <CheckItem label={`Сокет · ${selectedItems.cpu.socket}`} good={checks.socketCompatible} />
              <CheckItem label={`Пам’ять · ${selectedItems.cpu.ramType} / ${selectedItems.motherboard.memory}`} good={checks.memoryCompatible} />
              <CheckItem label={`PCIe · ${selectedItems.gpu.pcie} ↔ ${selectedItems.motherboard.pcie}`} good />
              <CheckItem label={`CPU + GPU · ${cpuGpuTdp} Вт TDP`} good />
            </div>
            <div className="compatibility-notices" aria-live="polite">
              {notices.map((notice) => (
                <article className={`compatibility-notice ${notice.tone}`} key={notice.title}>
                  <span className="compatibility-notice-icon">
                    {notice.tone === 'critical' ? <X size={16} /> : notice.tone === 'warning' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
                  </span>
                  <div><strong>{notice.title}</strong><span>{notice.message}</span></div>
                </article>
              ))}
            </div>
            <p className="power-summary">Для цієї збірки рекомендовано блок живлення від {recommendedPsu} Вт. Розрахунок орієнтовний і враховує запас для інших компонентів.</p>
          </section>
          <button className="outline-button" onClick={onBack}><ArrowLeft size={17} /> Змінити комплектуючі</button>
        </div>
        <aside className="budget-card"><span>Орієнтовна вартість</span><strong>{formatPrice(total)}</strong><p>3 комплектуючі · ціни наведено як приклад</p><button className="primary-button" onClick={onSave}><Bookmark size={17} /> Зберегти збірку</button>{savedNotice && <div className="save-alert"><CheckCircle2 size={16} /> Збірку збережено в браузері</div>}</aside>
      </div>
    </div>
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
