import type { DictMap } from '../types';

export const commonLayoutDict: DictMap = {
  // Common UI extras
  'common.saveChanges': {
    uk: 'Зберегти зміни', en: 'Save changes', pl: 'Zapisz zmiany', de: 'Änderungen speichern',
    fr: 'Enregistrer les modifications', es: 'Guardar cambios', ja: '変更を保存', zh: '保存更改',
  },
  'common.create': {
    uk: 'Створити', en: 'Create', pl: 'Utwórz', de: 'Erstellen',
    fr: 'Créer', es: 'Crear', ja: '作成', zh: '创建',
  },
  'common.apply': {
    uk: 'Застосувати', en: 'Apply', pl: 'Zastosuj', de: 'Anwenden',
    fr: 'Appliquer', es: 'Aplicar', ja: '適用', zh: '应用',
  },
  'common.reset': {
    uk: 'Скинути', en: 'Reset', pl: 'Resetuj', de: 'Zurücksetzen',
    fr: 'Réinitialiser', es: 'Restablecer', ja: 'リセット', zh: '重置',
  },
  'common.loading': {
    uk: 'Завантаження даних...', en: 'Loading data...', pl: 'Ładowanie danych...', de: 'Daten werden geladen...',
    fr: 'Chargement des données...', es: 'Cargando datos...', ja: 'データを読み込み中...', zh: '正在加载数据...',
  },
  'common.loadingShort': {
    uk: 'Завантаження...', en: 'Loading...', pl: 'Ładowanie...', de: 'Wird geladen...',
    fr: 'Chargement...', es: 'Cargando...', ja: '読み込み中...', zh: '加载中...',
  },
  'common.optional': {
    uk: 'необовʼязково', en: 'optional', pl: 'opcjonalnie', de: 'optional',
    fr: 'optionnel', es: 'opcional', ja: '任意', zh: '可选',
  },
  'common.total': {
    uk: 'Разом', en: 'Total', pl: 'Razem', de: 'Gesamt',
    fr: 'Total', es: 'Total', ja: '合計', zh: '总计',
  },
  'common.min': {
    uk: 'хв', en: 'min', pl: 'min', de: 'Min',
    fr: 'min', es: 'min', ja: '分', zh: '分钟',
  },
  'common.sec': {
    uk: 'с', en: 's', pl: 's', de: 's',
    fr: 's', es: 's', ja: '秒', zh: '秒',
  },
  'common.daysShort': {
    uk: 'д', en: 'd', pl: 'd', de: 'T',
    fr: 'j', es: 'd', ja: '日', zh: '天',
  },
  'common.pcs': {
    uk: 'шт', en: 'pcs', pl: 'szt', de: 'Stk',
    fr: 'pcs', es: 'uds', ja: '個', zh: '件',
  },
  'common.yesterday': {
    uk: 'Вчора', en: 'Yesterday', pl: 'Wczoraj', de: 'Gestern',
    fr: 'Hier', es: 'Ayer', ja: '昨日', zh: '昨天',
  },
  'common.errorPrefix': {
    uk: 'Помилка', en: 'Error', pl: 'Błąd', de: 'Fehler',
    fr: 'Erreur', es: 'Error', ja: 'エラー', zh: '错误',
  },

  // HelpTip & Modal
  'help.ariaPrefix': {
    uk: 'Довідка: {title}', en: 'Help: {title}', pl: 'Pomoc: {title}', de: 'Hilfe: {title}',
    fr: 'Aide : {title}', es: 'Ayuda: {title}', ja: 'ヘルプ: {title}', zh: '帮助：{title}',
  },
  'help.howToUse': {
    uk: 'Як користуватися', en: 'How to use', pl: 'Jak korzystać', de: 'Verwendung',
    fr: 'Comment utiliser', es: 'Cómo usar', ja: '使い方', zh: '使用说明',
  },
  'help.gotIt': {
    uk: 'Зрозуміло', en: 'Got it', pl: 'Rozumiem', de: 'Verstanden',
    fr: 'Compris', es: 'Entendido', ja: '了解', zh: '知道了',
  },
  'modal.closeAria': {
    uk: 'Закрити', en: 'Close', pl: 'Zamknij', de: 'Schließen',
    fr: 'Fermer', es: 'Cerrar', ja: '閉じる', zh: '关闭',
  },

  // AuthGate & Firebase auth
  'auth.taglineFull': {
    uk: 'Персональна стратегічна операційна система',
    en: 'Personal Strategic Operating System',
    pl: 'Osobisty Strategiczny System Operacyjny',
    de: 'Persönliches Strategisches Betriebssystem',
    fr: 'Système d’exploitation stratégique personnel',
    es: 'Sistema operativo estratégico personal',
    ja: 'パーソナル戦略オペレーティングシステム',
    zh: '个人战略操作系统',
  },
  'auth.signInTitle': {
    uk: 'Увійдіть у свій акаунт', en: 'Sign in to your account', pl: 'Zaloguj się na swoje konto', de: 'In Ihr Konto einloggen',
    fr: 'Connectez-vous à votre compte', es: 'Inicia sesión en tu cuenta', ja: 'アカウントにサインイン', zh: '登录您的账户',
  },
  'auth.syncDesc': {
    uk: 'Всі ваші задачі, звички, стратегії та фінанси надійно синхронізуються у хмарі Firebase для кожного пристрою.',
    en: 'All your tasks, habits, strategies, and finances sync securely in Firebase Cloud across every device.',
    pl: 'Wszystkie Twoje zadania, nawyki, strategie i finanse bezpiecznie synchronizują się w chmurze Firebase na każdym urządzeniu.',
    de: 'Alle Ihre Aufgaben, Gewohnheiten, Strategien und Finanzen werden sicher in der Firebase-Cloud über jedes Gerät synchronisiert.',
    fr: 'Toutes vos tâches, habitudes, stratégies et finances sont synchronisées en toute sécurité dans le cloud Firebase sur chaque appareil.',
    es: 'Todas tus tareas, hábitos, estrategias y finanzas se sincronizan de forma segura en Firebase Cloud en cada dispositivo.',
    ja: 'すべてのタスク、習慣、戦略、財務データはFirebaseクラウドに安全に同期され、どの端末でも利用できます。',
    zh: '您的所有任务、习惯、战略和财务数据都会通过 Firebase 云端安全同步到每台设备。',
  },
  'auth.googleSignIn': {
    uk: 'Увійти через Google', en: 'Sign in with Google', pl: 'Zaloguj się przez Google', de: 'Mit Google anmelden',
    fr: 'Se connecter avec Google', es: 'Iniciar sesión con Google', ja: 'Googleでサインイン', zh: '使用 Google 登录',
  },
  'auth.signingIn': {
    uk: 'Підключення...', en: 'Connecting...', pl: 'Łączenie...', de: 'Verbinden...',
    fr: 'Connexion...', es: 'Conectando...', ja: '接続中...', zh: '正在连接...',
  },
  'auth.footerCloud': {
    uk: 'Дані захищені та привʼязані до вашого Google-акаунту',
    en: 'Data is protected and linked to your Google account',
    pl: 'Dane są chronione i powiązane z Twoim kontem Google',
    de: 'Daten sind geschützt und mit Ihrem Google-Konto verknüpft',
    fr: 'Les données sont protégées et liées à votre compte Google',
    es: 'Los datos están protegidos y vinculados a tu cuenta de Google',
    ja: 'データは保護され、Googleアカウントに紐付けられています',
    zh: '数据受保护并与您的 Google 账户绑定',
  },
  'auth.errPopupBlocked': {
    uk: 'Браузер заблокував вікно входу. Дозвольте спливаючі вікна для цього сайту.',
    en: 'The browser blocked the sign-in window. Please allow pop-ups for this site.',
    pl: 'Przeglądarka zablokowała okno logowania. Zezwól na wyskakujące okna dla tej witryny.',
    de: 'Der Browser hat das Anmeldefenster blockiert. Bitte Pop-ups für diese Website erlauben.',
    fr: 'Le navigateur a bloqué la fenêtre de connexion. Veuillez autoriser les fenêtres contextuelles pour ce site.',
    es: 'El navegador bloqueó la ventana de inicio de sesión. Permite las ventanas emergentes para este sitio.',
    ja: 'ブラウザがサインインウィンドウをブロックしました。このサイトのポップアップを許可してください。',
    zh: '浏览器阻止了登录窗口，请允许本网站的弹出窗口。',
  },
  'auth.errPopupClosed': {
    uk: 'Вікно авторизації було закрито до завершення входу.',
    en: 'The sign-in window was closed before authentication completed.',
    pl: 'Okno logowania zostało zamknięte przed zakończeniem uwierzytelniania.',
    de: 'Das Anmeldefenster wurde vor Abschluss der Anmeldung geschlossen.',
    fr: 'La fenêtre de connexion a été fermée avant la fin de l’authentification.',
    es: 'La ventana de inicio de sesión se cerró antes de completar la autenticación.',
    ja: '認証が完了する前にサインインウィンドウが閉じられました。',
    zh: '登录窗口在验证完成前被关闭。',
  },
  'auth.errGeneric': {
    uk: 'Не вдалося увійти через Google. Спробуйте ще раз.',
    en: 'Could not sign in with Google. Please try again.',
    pl: 'Nie udało się zalogować przez Google. Spróbuj ponownie.',
    de: 'Anmeldung über Google fehlgeschlagen. Bitte versuchen Sie es erneut.',
    fr: 'Impossible de se connecter avec Google. Veuillez réessayer.',
    es: 'No se pudo iniciar sesión con Google. Inténtalo de nuevo.',
    ja: 'Googleでサインインできませんでした。もう一度お試しください。',
    zh: '无法通过 Google 登录，请重试。',
  },
  'auth.deniedTitle': {
    uk: 'Немає доступу', en: 'Access denied', pl: 'Brak dostępu', de: 'Zugriff verweigert',
    fr: 'Accès refusé', es: 'Acceso denegado', ja: 'アクセスが拒否されました', zh: '无访问权限',
  },
  'auth.deniedDesc': {
    uk: 'Обліковий запис {email} не внесено до списку дозволених або пошта не підтверджена.',
    en: 'Account {email} is not on the allowlist or email is not verified.',
    pl: 'Konto {email} nie znajduje się na liście dozwolonych lub e-mail nie jest potwierdzony.',
    de: 'Das Konto {email} steht nicht auf der Zulassungsliste oder die E-Mail ist nicht bestätigt.',
    fr: 'Le compte {email} n’est pas autorisé ou l’adresse e-mail n’est pas vérifiée.',
    es: 'La cuenta {email} no está en la lista permitida o el correo no está verificado.',
    ja: 'アカウント {email} は許可リストにないか、メール未確認です。',
    zh: '账户 {email} 不在允许列表中，或邮箱尚未验证。',
  },
  'auth.switchAccount': {
    uk: 'Увійти з іншим обліковим записом', en: 'Sign in with another account', pl: 'Zaloguj się na inne konto', de: 'Mit anderem Konto anmelden',
    fr: 'Changer de compte', es: 'Iniciar sesión con otra cuenta', ja: '別のアカウントでログイン', zh: '使用其他账号登录',
  },
  'auth.unconfiguredTitle': {
    uk: 'Firebase ще не налаштовано', en: 'Firebase is not configured yet', pl: 'Firebase nie jest jeszcze skonfigurowany', de: 'Firebase ist noch nicht eingerichtet',
    fr: 'Firebase n’est pas encore configuré', es: 'Firebase aún no está configurado', ja: 'Firebaseがまだ設定されていません', zh: '尚未配置 Firebase',
  },
  'auth.unconfiguredDesc': {
    uk: 'Для входу через Google, верифікації пошти та синхронізації між пристроями додайте параметри вашого проєкту Firebase.',
    en: 'Add your Firebase project configuration to enable Google sign-in and cross-device sync.',
    pl: 'Dodaj konfigurację projektu Firebase, aby włączyć logowanie Google i synchronizację między urządzeniami.',
    de: 'Fügen Sie Ihre Firebase-Projektkonfiguration hinzu, um Google-Anmeldung und Synchronisation zu aktivieren.',
    fr: 'Ajoutez la configuration de votre projet Firebase pour activer la connexion Google et la synchronisation.',
    es: 'Añade la configuración de tu proyecto Firebase para activar el acceso con Google y la sincronización.',
    ja: 'Googleサインインと端末間同期を有効にするにはFirebaseプロジェクト設定を追加してください。',
    zh: '请添加您的 Firebase 项目配置以启用 Google 登录和跨设备同步。',
  },
  'guide.reviewedCount': {
    uk: 'Переглянуто розділів: {done} з {total}', en: 'Sections reviewed: {done} of {total}', pl: 'Przejrzane sekcje: {done} z {total}', de: 'Angesehene Bereiche: {done} von {total}',
    fr: 'Sections consultées : {done} sur {total}', es: 'Secciones revisadas: {done} de {total}', ja: '確認済みセクション：{done} / {total}', zh: '已浏览章节：{done} / {total}',
  },
  'guide.closeAria': {
    uk: 'Закрити гайд', en: 'Close guide', pl: 'Zamknij przewodnik', de: 'Guide schließen',
    fr: 'Fermer le guide', es: 'Cerrar guía', ja: 'ガイドを閉じる', zh: '关闭指南',
  },
  'guide.nextModule': {
    uk: 'Наступний розділ', en: 'Next section', pl: 'Następna sekcja', de: 'Nächster Bereich',
    fr: 'Section suivante', es: 'Siguiente sección', ja: '次のセクション', zh: '下一章节',
  },
  'guide.findInPlus': {
    uk: 'Шукайте в меню «+»', en: 'Find it in the "+" menu', pl: 'Szukaj w menu «+»', de: 'Im «+»-Menü finden',
    fr: 'Disponible dans le menu « + »', es: 'Encuéntralo en el menú «+»', ja: '「+」メニューから開けます', zh: '可在「+」菜单中找到',
  },
  'guide.goToSection': {
    uk: 'Перейти до розділу', en: 'Go to section', pl: 'Przejdź do sekcji', de: 'Zum Bereich',
    fr: 'Aller à la section', es: 'Ir a la sección', ja: 'セクションへ移動', zh: '前往该模块',
  },

  // Layout & Sidebar & Command Menu
  'layout.motto': {
    uk: 'Особиста стратегічна ОС. Контролюй час, звички, цілі й фінанси в єдиній системі.',
    en: 'Personal strategic OS. Control your time, habits, goals, and finances in one unified system.',
    pl: 'Osobisty system strategiczny. Kontroluj czas, nawyki, cele i finanse w jednym spójnym systemie.',
    de: 'Persönliches strategisches OS. Steuern Sie Zeit, Gewohnheiten, Ziele und Finanzen in einem System.',
    fr: 'OS stratégique personnel. Maîtrisez temps, habitudes, objectifs et finances dans un système unifié.',
    es: 'SO estratégico personal. Controla tu tiempo, hábitos, objetivos y finanzas en un solo sistema.',
    ja: 'パーソナル戦略OS。時間、習慣、目標、財務を一つのシステムで統合管理。',
    zh: '个人战略操作系统。在一个统一系统中掌控时间、习惯、目标与财务。',
  },
  'layout.helpTitle': {
    uk: 'Про систему NEXOS', en: 'About NEXOS', pl: 'O systemie NEXOS', de: 'Über NEXOS',
    fr: 'À propos de NEXOS', es: 'Acerca de NEXOS', ja: 'NEXOSについて', zh: '关于 NEXOS',
  },
  'layout.helpDesc': {
    uk: 'Персональна стратегічна ОС обʼєднує планування, звички, OKR-цілі, фінанси та аналітику в єдиній системі. Користуйтесь нижнім меню на мобільному, боковою панеллю на компʼютері, а кнопка «+» відкриває швидке створення, ШІ та зворотний звʼязок.',
    en: 'Personal strategic OS unites planning, habits, OKR goals, finances, and analytics in one system. Use the bottom bar on mobile, sidebar on desktop, and the "+" button for quick creation, AI, and feedback.',
    pl: 'Osobisty system strategiczny łączy planowanie, nawyki, cele OKR, finanse i analitykę. Korzystaj z dolnego menu na telefonie, paska bocznego na komputerze oraz przycisku «+» do szybkiego tworzenia, AI i opinii.',
    de: 'Das persönliche strategische OS vereint Planung, Gewohnheiten, OKR-Ziele, Finanzen und Analytik. Nutzen Sie das untere Menü mobil, die Seitenleiste am Desktop und «+» für Schnellerstellung, KI und Feedback.',
    fr: 'L’OS stratégique personnel réunit planification, habitudes, objectifs OKR, finances et analytique. Utilisez la barre inférieure sur mobile, la barre latérale sur PC et le bouton « + » pour la création rapide, l’IA et les avis.',
    es: 'El SO estratégico personal reúne planificación, hábitos, objetivos OKR, finanzas y analítica. Usa la barra inferior en móvil, la barra lateral en PC y el botón «+» para creación rápida, IA y comentarios.',
    ja: 'パーソナル戦略OSは、計画・習慣・OKR目標・財務・分析を統合します。モバイルでは下部バー、PCではサイドバー、そして「+」ボタンでクイック作成・AI・フィードバックを利用できます。',
    zh: '个人战略操作系统将计划、习惯、OKR目标、财务和分析集于一体。移动端使用底部栏，电脑端使用侧边栏，「+」按钮可快速创建、调用 AI 和提交反馈。',
  },
  'layout.aiShort': {
    uk: 'ШІ', en: 'AI', pl: 'AI', de: 'KI',
    fr: 'IA', es: 'IA', ja: 'AI', zh: 'AI',
  },
  'layout.openGuideTooltip': {
    uk: 'Відкрити гайд системи', en: 'Open system guide', pl: 'Otwórz przewodnik', de: 'System-Guide öffnen',
    fr: 'Ouvrir le guide du système', es: 'Abrir guía del sistema', ja: 'システムガイドを開く', zh: '打开系统指南',
  },
  'layout.feedbackCount': {
    uk: 'Відгуки ({count})', en: 'Feedback ({count})', pl: 'Opinie ({count})', de: 'Feedback ({count})',
    fr: 'Avis ({count})', es: 'Comentarios ({count})', ja: 'フィードバック ({count})', zh: '反馈 ({count})',
  },
  'layout.quickControlTitle': {
    uk: 'Швидке управління і швидкі дії',
    en: 'Quick controls & actions',
    pl: 'Szybkie sterowanie i akcje',
    de: 'Schnellsteuerung & Aktionen',
    fr: 'Contrôle rapide et actions',
    es: 'Control rápido y acciones',
    ja: 'クイック操作・アクション',
    zh: '快捷控制与操作',
  },
  'layout.aiAssistantCard': {
    uk: 'ШІ-помічник NEXOS', en: 'NEXOS AI Assistant', pl: 'Asystent AI NEXOS', de: 'NEXOS KI-Assistent',
    fr: 'Assistant IA NEXOS', es: 'Asistente IA NEXOS', ja: 'NEXOS AIアシスタント', zh: 'NEXOS AI 助手',
  },
  'layout.aiAssistantSub': {
    uk: 'Текст, голос, фото чеку або нотатки',
    en: 'Text, voice, receipt photo, or note scan',
    pl: 'Tekst, głos, zdjęcie paragonu lub notatki',
    de: 'Text, Sprache, Belegfoto oder Notizscan',
    fr: 'Texte, voix, photo de reçu ou de note',
    es: 'Texto, voz, foto de recibo o nota',
    ja: 'テキスト・音声・レシート写真・ノート読取',
    zh: '文本、语音、小票照片或笔记扫描',
  },
  'layout.quickNav': {
    uk: 'Швидкий перехід', en: 'Quick navigation', pl: 'Szybka nawigacja', de: 'Schnellnavigation',
    fr: 'Navigation rapide', es: 'Navegación rápida', ja: 'クイック移動', zh: '快速跳转',
  },
  'layout.guideTitleShort': {
    uk: 'Гайд по NEXOS', en: 'NEXOS Guide', pl: 'Przewodnik NEXOS', de: 'NEXOS-Guide',
    fr: 'Guide NEXOS', es: 'Guía NEXOS', ja: 'NEXOSガイド', zh: 'NEXOS 指南',
  },
  'layout.guideSub': {
    uk: 'Покроково по кожному модулю', en: 'Step-by-step across every module', pl: 'Krok po kroku po każdym module', de: 'Schritt für Schritt durch jedes Modul',
    fr: 'Étape par étape pour chaque module', es: 'Paso a paso por cada módulo', ja: '各モジュールをステップごとに案内', zh: '逐模块交互式指南',
  },
  'layout.habitsToday': {
    uk: 'Звички сьогодні', en: "Today's habits", pl: 'Nawyki dziś', de: 'Gewohnheiten heute',
    fr: 'Habitudes du jour', es: 'Hábitos de hoy', ja: '今日の習慣', zh: '今日习惯',
  },
  'layout.noHabitsYet': {
    uk: 'Звичок ще немає', en: 'No habits yet', pl: 'Brak nawyków', de: 'Noch keine Gewohnheiten',
    fr: 'Aucune habitude pour le moment', es: 'Aún no hay hábitos', ja: '習慣がまだありません', zh: '暂无习惯',
  },
  'layout.viewAnalyticsBtn': {
    uk: 'Аналітика', en: 'Analytics', pl: 'Analityka', de: 'Analytik',
    fr: 'Analytique', es: 'Analítica', ja: '分析', zh: '分析',
  },
  'layout.historyBtn': {
    uk: 'Журнал', en: 'History', pl: 'Historia', de: 'Verlauf',
    fr: 'Historique', es: 'Historial', ja: '履歴', zh: '日志',
  },

  // Feedback tab inside + menu
  'feedback.subtitle': {
    uk: 'Залишайте коментарі, пропозиції та знайдені недоліки прямо під час роботи з системою.',
    en: 'Leave comments, ideas, or report bugs right while using the system.',
    pl: 'Dodawaj komentarze, pomysły i zgłaszaj błędy bezpośrednio podczas pracy w systemie.',
    de: 'Hinterlassen Sie Kommentare, Ideen oder gefundene Fehler direkt während der Nutzung.',
    fr: 'Laissez vos commentaires, suggestions ou bugs repérés directement en utilisant le système.',
    es: 'Deja comentarios, sugerencias o errores encontrados directamente mientras usas el sistema.',
    ja: 'システムを利用しながら、コメント・改善提案・不具合をそのまま記録できます。',
    zh: '在使用系统时随时记录评论、建议或发现的问题。',
  },
  'feedback.typeLabel': {
    uk: 'Тип звернення', en: 'Feedback type', pl: 'Typ zgłoszenia', de: 'Art der Rückmeldung',
    fr: 'Type de retour', es: 'Tipo de comentario', ja: '種類', zh: '反馈类型',
  },
  'feedback.typeSuggestion': {
    uk: 'Пропозиція', en: 'Suggestion', pl: 'Propozycja', de: 'Vorschlag',
    fr: 'Suggestion', es: 'Sugerencia', ja: '改善提案', zh: '改进建议',
  },
  'feedback.typeBug': {
    uk: 'Недолік / Баг', en: 'Bug / Issue', pl: 'Błąd / Uwaga', de: 'Fehler / Mangel',
    fr: 'Défaut / Bug', es: 'Error / Fallo', ja: '不具合・バグ', zh: '缺陷 / Bug',
  },
  'feedback.typeComment': {
    uk: 'Коментар', en: 'Comment', pl: 'Komentarz', de: 'Kommentar',
    fr: 'Commentaire', es: 'Comentario', ja: 'コメント', zh: '备注评论',
  },
  'feedback.areaLabel': {
    uk: 'Розділ системи', en: 'System section', pl: 'Sekcja systemu', de: 'Systembereich',
    fr: 'Section du système', es: 'Sección del sistema', ja: '対象セクション', zh: '所属模块',
  },
  'feedback.placeholder': {
    uk: 'Опишіть ідею, коментар або що саме працює не так...',
    en: 'Describe your idea, comment, or what seems off...',
    pl: 'Opisz swój pomysł, komentarz lub co nie działa poprawnie...',
    de: 'Beschreiben Sie Ihre Idee, Ihren Kommentar oder das Problem...',
    fr: 'Décrivez votre idée, commentaire ou ce qui pose problème...',
    es: 'Describe tu idea, comentario o qué no funciona bien...',
    ja: 'アイデア、コメント、または不具合の内容を記入してください...',
    zh: '描述您的想法、建议或发现的问题...',
  },
  'feedback.submit': {
    uk: 'Надіслати відгук', en: 'Submit feedback', pl: 'Wyślij opinię', de: 'Feedback senden',
    fr: 'Envoyer l’avis', es: 'Enviar comentario', ja: 'フィードバックを送信', zh: '提交反馈',
  },
  'feedback.savedToast': {
    uk: 'Відгук збережено', en: 'Feedback saved', pl: 'Opinia zapisana', de: 'Feedback gespeichert',
    fr: 'Avis enregistré', es: 'Comentario guardado', ja: 'フィードバックを保存しました', zh: '反馈已保存',
  },
  'feedback.myNotesTitle': {
    uk: 'Мої зауваження та пропозиції ({count})',
    en: 'My notes & suggestions ({count})',
    pl: 'Moje uwagi i propozycje ({count})',
    de: 'Meine Hinweise & Vorschläge ({count})',
    fr: 'Mes remarques et suggestions ({count})',
    es: 'Mis notas y sugerencias ({count})',
    ja: '自分のメモと提案 ({count})',
    zh: '我的反馈与建议 ({count})',
  },
  'feedback.empty': {
    uk: 'Поки що записів немає. Надішліть першу ідею або коментар вище.',
    en: 'No entries yet. Submit your first idea or comment above.',
    pl: 'Brak wpisów. Wyślij pierwszy pomysł lub komentarz powyżej.',
    de: 'Noch keine Einträge. Senden Sie oben Ihre erste Idee oder Ihren Kommentar.',
    fr: 'Aucune entrée pour l’instant. Envoyez votre première idée ou commentaire ci-dessus.',
    es: 'Aún no hay registros. Envía tu primera idea o comentario arriba.',
    ja: 'まだ記録がありません。上のフォームから最初の意見やアイデアを送信してください。',
    zh: '暂无记录，请在上方提交您的第一条建议或评论。',
  },
  'feedback.statusResolved': {
    uk: 'Виконано', en: 'Resolved', pl: 'Zrealizowano', de: 'Erledigt',
    fr: 'Résolu', es: 'Resuelto', ja: '対応済み', zh: '已解决',
  },
  'feedback.statusOpen': {
    uk: 'Відкрито', en: 'Open', pl: 'Otwarte', de: 'Offen',
    fr: 'Ouvert', es: 'Abierto', ja: '未対応', zh: '待处理',
  },
  'feedback.toggleStatus': {
    uk: 'Змінити статус', en: 'Toggle status', pl: 'Zmień status', de: 'Status ändern',
    fr: 'Changer le statut', es: 'Cambiar estado', ja: 'ステータス切替', zh: '切换状态',
  },

  // Quick Create tabs inside + menu
  'quickCreate.task': {
    uk: 'Задача', en: 'Task', pl: 'Zadanie', de: 'Aufgabe',
    fr: 'Tâche', es: 'Tarea', ja: 'タスク', zh: '任务',
  },
  'quickCreate.habit': {
    uk: 'Звичка', en: 'Habit', pl: 'Nawyk', de: 'Gewohnheit',
    fr: 'Habitude', es: 'Hábito', ja: '習慣', zh: '习惯',
  },
  'quickCreate.finance': {
    uk: 'Фінанси', en: 'Finance', pl: 'Finanse', de: 'Finanzen',
    fr: 'Finances', es: 'Finanzas', ja: '財務', zh: '财务',
  },
  'quickCreate.goal': {
    uk: 'Ціль', en: 'Goal', pl: 'Cel', de: 'Ziel',
    fr: 'Objectif', es: 'Objetivo', ja: '目標', zh: '目标',
  },
  'quickCreate.taskPlaceholder': {
    uk: 'Назва задачі...', en: 'Task title...', pl: 'Nazwa zadania...', de: 'Aufgabenname...',
    fr: 'Titre de la tâche...', es: 'Nombre de la tarea...', ja: 'タスク名...', zh: '任务名称...',
  },
  'quickCreate.durationMin': {
    uk: 'Тривалість (хв)', en: 'Duration (min)', pl: 'Czas (min)', de: 'Dauer (Min)',
    fr: 'Durée (min)', es: 'Duración (min)', ja: '所要時間 (分)', zh: '时长 (分钟)',
  },
  'quickCreate.addTask': {
    uk: 'Додати задачу', en: 'Add task', pl: 'Dodaj zadanie', de: 'Aufgabe hinzufügen',
    fr: 'Ajouter la tâche', es: 'Añadir tarea', ja: 'タスクを追加', zh: '添加任务',
  },
  'quickCreate.habitPlaceholder': {
    uk: 'Назва звички (напр. Спорт, Читання)...',
    en: 'Habit name (e.g. Workout, Reading)...',
    pl: 'Nazwa nawyku (np. Sport, Czytanie)...',
    de: 'Gewohnheit (z. B. Sport, Lesen)...',
    fr: 'Nom de l’habitude (ex. Sport, Lecture)...',
    es: 'Nombre del hábito (ej. Deporte, Lectura)...',
    ja: '習慣名（例：運動、読書）...',
    zh: '习惯名称（例如：运动、阅读）...',
  },
  'quickCreate.addHabit': {
    uk: 'Додати звичку', en: 'Add habit', pl: 'Dodaj nawyk', de: 'Gewohnheit hinzufügen',
    fr: 'Ajouter l’habitude', es: 'Añadir hábito', ja: '習慣を追加', zh: '添加习惯',
  },
  'quickCreate.expense': {
    uk: 'Витрата', en: 'Expense', pl: 'Wydatek', de: 'Ausgabe',
    fr: 'Dépense', es: 'Gasto', ja: '支出', zh: '支出',
  },
  'quickCreate.income': {
    uk: 'Дохід', en: 'Income', pl: 'Przychód', de: 'Einnahme',
    fr: 'Revenu', es: 'Ingreso', ja: '収入', zh: '收入',
  },
  'quickCreate.txDescPlaceholder': {
    uk: 'Опис транзакції...', en: 'Transaction description...', pl: 'Opis transakcji...', de: 'Transaktionsbeschreibung...',
    fr: 'Description de l’opération...', es: 'Descripción de la operación...', ja: '取引内容...', zh: '交易描述...',
  },
  'quickCreate.amountPlaceholder': {
    uk: 'Сума', en: 'Amount', pl: 'Kwota', de: 'Betrag',
    fr: 'Montant', es: 'Importe', ja: '金額', zh: '金额',
  },
  'quickCreate.addTx': {
    uk: 'Додати транзакцію', en: 'Add transaction', pl: 'Dodaj transakcję', de: 'Transaktion hinzufügen',
    fr: 'Ajouter l’opération', es: 'Añadir operación', ja: '取引を追加', zh: '添加交易',
  },
  'quickCreate.goalPlaceholder': {
    uk: 'Назва стратегічної цілі...', en: 'Strategic goal title...', pl: 'Nazwa celu strategicznego...', de: 'Strategisches Ziel...',
    fr: 'Titre de l’objectif stratégique...', es: 'Nombre del objetivo estratégico...', ja: '戦略目標のタイトル...', zh: '战略目标名称...',
  },
  'quickCreate.addGoal': {
    uk: 'Додати ціль', en: 'Add goal', pl: 'Dodaj cel', de: 'Ziel hinzufügen',
    fr: 'Ajouter l’objectif', es: 'Añadir objetivo', ja: '目標を追加', zh: '添加目标',
  },

  // ImageCropper
  'cropper.title': {
    uk: 'Вибір фрагмента фото', en: 'Select photo area', pl: 'Wybierz fragment zdjęcia', de: 'Bildbereich auswählen',
    fr: 'Sélectionner une zone de la photo', es: 'Seleccionar área de la foto', ja: '写真の範囲を選択', zh: '选择图片区域',
  },
  'cropper.hint': {
    uk: 'Виділіть потрібну частину чеку або сторінки блокноту (перетягніть мишкою чи пальцем):',
    en: 'Drag with mouse or finger to select the desired part of your receipt or notebook page:',
    pl: 'Przeciągnij myszką lub palcem, aby zaznaczyć fragment paragonu albo notatki:',
    de: 'Ziehen Sie mit Maus oder Finger, um den gewünschten Bereich des Belegs oder Notizblatts auszuwählen:',
    fr: 'Faites glisser avec la souris ou le doigt pour sélectionner la zone souhaitée du reçu ou de la note :',
    es: 'Arrastra con el ratón o el dedo para seleccionar la parte deseada del recibo o nota:',
    ja: 'マウスや指でドラッグして、レシートやノートの必要な部分を選択してください：',
    zh: '用鼠标或手指拖动框选小票或笔记中需要的区域：',
  },
  'cropper.fullPhoto': {
    uk: 'Усе фото', en: 'Full photo', pl: 'Całe zdjęcie', de: 'Ganzes Foto',
    fr: 'Photo entière', es: 'Foto completa', ja: '写真全体', zh: '整张图片',
  },
  'cropper.sizePercent': {
    uk: 'Область: {w}% × {h}%', en: 'Area: {w}% × {h}%', pl: 'Obszar: {w}% × {h}%', de: 'Bereich: {w}% × {h}%',
    fr: 'Zone : {w}% × {h}%', es: 'Área: {w}% × {h}%', ja: '範囲: {w}% × {h}%', zh: '区域：{w}% × {h}%',
  },
  'cropper.applyCrop': {
    uk: 'Застосувати фрагмент', en: 'Use selected area', pl: 'Użyj zaznaczenia', de: 'Ausschnitt verwenden',
    fr: 'Utiliser la sélection', es: 'Usar selección', ja: '選択範囲を使用', zh: '使用所选区域',
  },
  'cropper.useFull': {
    uk: 'Взяти все фото', en: 'Use full photo', pl: 'Użyj całego zdjęcia', de: 'Ganzes Foto nehmen',
    fr: 'Prendre toute la photo', es: 'Usar foto completa', ja: '全体を使用', zh: '使用整张图片',
  },

  // System Guide
  'guide.stepOf': {
    uk: 'Крок {current} з {total}', en: 'Step {current} of {total}', pl: 'Krok {current} z {total}', de: 'Schritt {current} von {total}',
    fr: 'Étape {current} sur {total}', es: 'Paso {current} de {total}', ja: 'ステップ {current} / {total}', zh: '第 {current} 步 / 共 {total} 步',
  },
  'guide.tipLabel': {
    uk: 'Порада:', en: 'Tip:', pl: 'Wskazówka:', de: 'Tipp:',
    fr: 'Astuce :', es: 'Consejo:', ja: 'ヒント：', zh: '提示：',
  },
  'guide.mod0.title': {
    uk: 'Головна і Помодоро-фокус', en: 'Dashboard & Pomodoro Focus', pl: 'Pulpit i Fokus Pomodoro', de: 'Startseite & Pomodoro-Fokus',
    fr: 'Accueil et Focus Pomodoro', es: 'Inicio y Enfoque Pomodoro', ja: 'ダッシュボードとポモドーロ集中', zh: '首页与番茄钟专注',
  },
  'guide.mod0.subtitle': {
    uk: 'Ваш щоденний центр керування часом, звичками та концентрацією',
    en: 'Your daily command center for time, habits, and deep concentration',
    pl: 'Twoje codzienne centrum zarządzania czasem, nawykami i koncentracją',
    de: 'Ihre tägliche Kommandozentrale für Zeit, Gewohnheiten und Fokus',
    fr: 'Votre centre de pilotage quotidien pour le temps, les habitudes et la concentration',
    es: 'Tu centro diario de control para tiempo, hábitos y concentración',
    ja: '時間・習慣・集中力を管理する毎日の司令塔',
    zh: '掌控每日时间、习惯与专注力的核心面板',
  },
  'guide.mod0.p1': {
    uk: 'Налаштовуйте Помодоро-таймер (робота, коротка та довга перерви, цикли) прямо з картки на Головній — працює і на телефоні, і на ПК.',
    en: 'Customize your Pomodoro timer (work, short/long breaks, cycles) directly from the Dashboard card — works smoothly on phone and desktop.',
    pl: 'Dostosuj timer Pomodoro (praca, krótka i długa przerwa, cykle) prosto z karty na Pulpicie — działa na telefonie i komputerze.',
    de: 'Passen Sie den Pomodoro-Timer (Fokus, kurze/lange Pause, Zyklen) direkt auf der Startseite an — mobil und am PC.',
    fr: 'Réglez votre minuteur Pomodoro (travail, pauses courtes/longues, cycles) directement depuis l’accueil — sur mobile et ordinateur.',
    es: 'Configura el temporizador Pomodoro (enfoque, pausas corta/larga, ciclos) desde la tarjeta del Inicio en móvil y PC.',
    ja: 'ポモドーロタイマー（作業・小休憩・長休憩・サイクル数）をホームカードから直接設定できます。スマホ・PC両対応。',
    zh: '直接在首页卡片配置番茄钟（工作、短休、长休、循环），手机与电脑均顺畅可用。',
  },
  'guide.mod0.p2': {
    uk: 'Відмічайте звички одним дотиком, створюйте швидкі задачі та стежте за індексом ризику перевантаження.',
    en: 'Check off habits in one tap, create quick tasks, and monitor your overload risk index.',
    pl: 'Odznaczaj nawyki jednym dotknięciem, twórz szybkie zadania i kontroluj wskaźnik ryzyka przeciążenia.',
    de: 'Haken Sie Gewohnheiten mit einem Tipp ab, erstellen Sie Schnellaufgaben und behalten Sie Ihren Überlastungsindex im Blick.',
    fr: 'Validez vos habitudes d’un geste, créez des tâches rapides et surveillez votre indice de risque.',
    es: 'Marca hábitos con un toque, crea tareas rápidas y vigila tu índice de riesgo de sobrecarga.',
    ja: 'ワンタップで習慣をチェックし、タスクを素早く追加し、負荷リスク指数を確認できます。',
    zh: '一键打卡习惯、快速创建任务，并实时关注过载风险指数。',
  },
  'guide.mod0.p3': {
    uk: 'Вибирайте стиль та інтенсивність персонального ШІ у модальному вікні «+» або в Налаштуваннях.',
    en: 'Choose your AI assistant style in the "+" command menu or in Settings.',
    pl: 'Wybierz styl swojego asystenta AI w menu «+» lub w Ustawieniach.',
    de: 'Wählen Sie den Stil Ihres KI-Assistenten im «+»-Menü oder in den Einstellungen.',
    fr: 'Choisissez le style de votre assistant IA dans le menu « + » ou dans les Paramètres.',
    es: 'Elige el estilo de tu asistente IA en el menú «+» o en Configuración.',
    ja: '「+」コマンドメニューまたは設定画面からAIアシスタントのスタイルを選択できます。',
    zh: '可在「+」快捷菜单或设置中选择 AI 助手的沟通风格。',
  },
  'guide.mod0.tip': {
    uk: 'Кнопка «+» обʼєднує швидке створення, ШІ-помічника, чеки/нотатки та журнал зауважень в одному місці.',
    en: 'The "+" button combines quick create, AI assistant, receipt/note scans, and feedback in one place.',
    pl: 'Przycisk «+» łączy szybkie tworzenie, asystenta AI, paragony/notatki oraz dziennik uwag w jednym miejscu.',
    de: 'Die Taste «+» vereint Schnellerstellung, KI-Assistent, Beleg-/Notizscan und Feedback an einem Ort.',
    fr: 'Le bouton « + » réunit création rapide, assistant IA, scans de reçus/notes et avis au même endroit.',
    es: 'El botón «+» reúne creación rápida, asistente IA, escaneo de recibos/notas y comentarios en un solo lugar.',
    ja: '「+」ボタンひとつにクイック作成、AIアシスタント、レシート/ノート読取、フィードバック機能が集約されています。',
    zh: '「+」按钮集成了快速创建、AI 助手、票据/笔记扫描与意见反馈功能。',
  },
  'guide.mod1.title': {
    uk: 'Планер, повтори та фото нотаток', en: 'Planner, Recurrence & Note Photos', pl: 'Planer, powtórzenia i zdjęcia notatek', de: 'Planer, Wiederholungen & Notizfotos',
    fr: 'Planificateur, récurrence et photos de notes', es: 'Planificador, recurrencia y fotos de notas', ja: 'プランナー・繰り返し・ノート読取', zh: '日程规划、周期重复与笔记拍照',
  },
  'guide.mod1.subtitle': {
    uk: 'Гнучке планування дня, тижня, місяця й автоматичні повторювані події',
    en: 'Flexible day, week, month planning and automatic recurring events',
    pl: 'Elastyczne planowanie dnia, tygodnia, miesiąca i cykliczne wydarzenia',
    de: 'Flexible Tages-, Wochen- und Monatsplanung mit automatischen Serienterminen',
    fr: 'Planification souple jour, semaine, mois et événements récurrents automatiques',
    es: 'Planificación flexible diaria, semanal, mensual y eventos recurrentes automáticos',
    ja: '日・週・月の柔軟な計画と自動繰り返しイベント設定',
    zh: '灵活的日/周/月视图规划与自动周期性日程',
  },
  'guide.mod1.p1': {
    uk: 'Налаштовуйте повторюваність подій: щодня, кожні N днів (напр., через 1 день) або вибрані дні тижня (напр., спортивна секція 3 рази на тиждень).',
    en: 'Set event recurrence: daily, every N days (e.g. every other day), or selected weekdays (e.g. gym 3x a week).',
    pl: 'Ustawiaj cykliczność wydarzeń: codziennie, co N dni (np. co drugi dzień) lub w wybrane dni tygodnia (np. trening 3x w tygodniu).',
    de: 'Legen Sie Terminwiederholungen fest: täglich, alle N Tage (z. B. jeden 2. Tag) oder bestimmte Wochentage (z. B. Sport 3×/Woche).',
    fr: 'Définissez la récurrence : chaque jour, tous les N jours (ex. un jour sur deux) ou certains jours (ex. sport 3×/sem.).',
    es: 'Configura la recurrencia: diario, cada N días (ej. día por medio) o días de la semana elegidos (ej. deporte 3 veces/semana).',
    ja: 'イベントの繰り返しを設定できます：毎日、N日ごと（例：1日おき）、曜日指定（例：週3回のジム）。',
    zh: '支持多种事件重复规则：每天、每隔 N 天（如隔天一次）或指定星期几（如每周 3 次运动）。',
  },
  'guide.mod1.p2': {
    uk: 'Завантажуйте фото сторінок блокнота й обирайте потрібний фрагмент — ШІ перетворить записи на задачі та події.',
    en: 'Upload photos of notebook pages and crop the exact fragment — AI turns notes into tasks and events.',
    pl: 'Przesyłaj zdjęcia stron z notatnika i kadruj wybrany fragment — AI zamieni zapiski w zadania i wydarzenia.',
    de: 'Laden Sie Fotos von Notizbuchseiten hoch und schneiden Sie den gewünschten Bereich zu — KI erstellt daraus Aufgaben und Termine.',
    fr: 'Importez des photos de pages de carnet et recadrez la zone souhaitée — l’IA transforme vos notes en tâches et événements.',
    es: 'Sube fotos de páginas de cuaderno y recorta el fragmento exacto — la IA convertirá tus notas en tareas y eventos.',
    ja: 'ノートページの写真をアップロードして必要な範囲を切り抜くと、AIがタスクや予定に変換します。',
    zh: '上传笔记本照片并框选所需区域，AI 自动将其转化为待办任务和日程事件。',
  },
  'guide.mod1.p3': {
    uk: 'Використовуйте «Підсумки дня через ШІ», щоб автоматично сформувати структурований підсумок досягнень і фокус на завтра.',
    en: 'Use "AI Day Summary" to automatically craft a structured recap of achievements and tomorrow’s focus.',
    pl: 'Użyj «Podsumowania dnia AI», aby automatycznie utworzyć przejrzysty bilans osiągnięć i plan na jutro.',
    de: 'Nutzen Sie die «KI-Tageszusammenfassung» für ein strukturiertes Fazit und den Fokus für morgen.',
    fr: 'Utilisez le « Bilan du jour IA » pour générer automatiquement vos réussites et les priorités de demain.',
    es: 'Usa el «Resumen del día con IA» para redactar automáticamente tus logros y el enfoque de mañana.',
    ja: '「AI日のまとめ」を使うと、今日の成果と明日の重点を構造化して自動生成できます。',
    zh: '使用「AI 每日总结」自动生成当日成果复盘与明日重点。',
  },
  'guide.mod1.tip': {
    uk: 'У календарі Місяця підсвічуються дні, на які заплановані події та задачі.',
    en: 'In Month view, days with scheduled tasks and events are clearly highlighted.',
    pl: 'W widoku miesiąca dni z zaplanowanymi zadaniami i wydarzeniami są wyraźnie podświetlone.',
    de: 'In der Monatsansicht sind Tage mit geplanten Aufgaben und Terminen übersichtlich markiert.',
    fr: 'Dans la vue Mois, les jours contenant des tâches ou événements planifiés sont mis en évidence.',
    es: 'En la vista mensual se destacan claramente los días con tareas y eventos programados.',
    ja: '月間カレンダーでは、予定やタスクがある日がわかりやすく表示されます。',
    zh: '月视图中会清晰标记已安排任务与事件的日期。',
  },
  'guide.mod2.title': {
    uk: 'Фінанси, рахунки та імпорт Excel/CSV', en: 'Finance, Accounts & Excel/CSV Import', pl: 'Finanse, konta i import Excel/CSV', de: 'Finanzen, Konten & Excel/CSV-Import',
    fr: 'Finances, comptes et import Excel/CSV', es: 'Finanzas, cuentas e importación Excel/CSV', ja: '財務・口座管理・Excel/CSV取込', zh: '财务、多账户与 Excel/CSV 导入',
  },
  'guide.mod2.subtitle': {
    uk: 'Окремі карткові/готівкові рахунки, деталізація чеків і банківські виписки',
    en: 'Separate card/cash accounts, itemized receipts, and bank statements',
    pl: 'Osobne konta kartowe/gotówkowe, szczegółowe paragony i wyciągi bankowe',
    de: 'Getrennte Karten-/Barkonten, detaillierte Belege und Kontoauszüge',
    fr: 'Comptes carte/espèces séparés, reçus détaillés et relevés bancaires',
    es: 'Cuentas de tarjeta/efectivo separadas, recibos detallados y extractos bancarios',
    ja: 'カード・現金の口座別管理、レシート明細、銀行明細インポート',
    zh: '银行卡/现金独立账户、小票商品明细与流水对账导入',
  },
  'guide.mod2.p1': {
    uk: 'Створюйте необмежену кількість рахунків (картки, готівка) у UAH, USD або EUR, здійснюйте перекази між ними та відстежуйте чистий капітал.',
    en: 'Create unlimited accounts (cards, cash) in UAH, USD, or EUR, transfer between them, and track net worth.',
    pl: 'Twórz dowolną liczbę kont (karty, gotówka) w UAH, USD lub EUR, wykonuj przelewy między nimi i śledź bilans.',
    de: 'Erstellen Sie beliebig viele Konten (Karten, Bargeld) in UAH, USD oder EUR, überweisen Sie dazwischen und verfolgen Sie Ihr Vermögen.',
    fr: 'Créez un nombre illimité de comptes (cartes, espèces) en UAH, USD ou EUR, effectuez des virements et suivez votre capital.',
    es: 'Crea cuentas ilimitadas (tarjetas, efectivo) en UAH, USD o EUR, transfiere entre ellas y controla tu capital neto.',
    ja: 'UAH・USD・EURの口座（カード・現金）を無制限に作成し、口座間振替や純資産を追跡できます。',
    zh: '支持创建 UAH、USD、EUR 的多张银行卡或现金账户，支持账户互转与净资产统计。',
  },
  'guide.mod2.p2': {
    uk: 'Завантажуйте Excel (.xlsx/.xls) або CSV-виписки банків: система розпізнає колонки, звіряє залишок і коригує фінансові дані.',
    en: 'Import Excel (.xlsx/.xls) or CSV bank statements: NEXOS maps columns, reconciles balances, and adjusts your ledger.',
    pl: 'Importuj wyciągi bankowe Excel (.xlsx/.xls) lub CSV: system rozpoznaje kolumny, uzgadnia saldo i aktualizuje finanse.',
    de: 'Importieren Sie Excel- (.xlsx/.xls) oder CSV-Kontoauszüge: NEXOS erkennt Spalten, gleicht Salden ab und aktualisiert Ihre Finanzen.',
    fr: 'Importez vos relevés bancaires Excel (.xlsx/.xls) ou CSV : le système détecte les colonnes, rapproche les soldes et ajuste vos données.',
    es: 'Importa extractos bancarios en Excel (.xlsx/.xls) o CSV: el sistema detecta columnas, concilia saldos y ajusta tus finanzas.',
    ja: 'Excel (.xlsx/.xls) や CSV の銀行明細を取り込むと、列を自動判定して残高照合・データ補正を行います。',
    zh: '支持导入 Excel (.xlsx/.xls) 或 CSV 银行账单，系统自动识别列字段、核对余额并更新财务记录。',
  },
  'guide.mod2.p3': {
    uk: 'При скануванні чеків кожен товар видно детально, а відсутні категорії ШІ пропонує та додає автоматично.',
    en: 'When scanning receipts, every item is listed in detail, and AI proposes and creates missing categories automatically.',
    pl: 'Podczas skanowania paragonów każda pozycja jest widoczna osobno, a brakujące kategorie AI dodaje automatycznie.',
    de: 'Beim Belegscan wird jede Position einzeln aufgelistet, und fehlende Kategorien schlägt die KI automatisch vor.',
    fr: 'Lors du scan de reçus, chaque article est détaillé et l’IA propose et crée automatiquement les catégories manquantes.',
    es: 'Al escanear recibos cada producto se muestra al detalle, y la IA propone y crea automáticamente las categorías faltantes.',
    ja: 'レシート読取では各商品が明細化され、不足しているカテゴリはAIが自動提案・作成します。',
    zh: '扫描小票时逐项列出商品明细，若缺少分类将由 AI 自动建议并创建。',
  },
  'guide.mod2.tip': {
    uk: 'У списку операцій доступні окремі фільтри «Дохідні», «Витратні», пошук і детальний розбір кожної позиції.',
    en: 'Filter transactions by Income, Expense, search query, and inspect itemized breakdowns in one click.',
    pl: 'Filtruj operacje po przychodach, wydatkach i wyszukiwarce oraz przeglądaj szczegóły pozycji.',
    de: 'Filtern Sie Transaktionen nach Einnahmen, Ausgaben und Suche und öffnen Sie Details pro Posten.',
    fr: 'Filtrez vos opérations par revenus, dépenses ou recherche et consultez le détail article par article.',
    es: 'Filtra operaciones por ingresos, gastos o búsqueda y revisa el desglose detallado de cada movimiento.',
    ja: '取引一覧では「収入」「支出」タブ切替や検索、各明細の詳細確認がワンクリックで行えます。',
    zh: '流水列表中支持「收入」「支出」分栏筛选、关键词检索及每笔明细查看。',
  },
  'guide.mod3.title': {
    uk: 'Стратегія та OKR із ШІ', en: 'Strategy & AI OKRs', pl: 'Strategia i OKR z AI', de: 'Strategie & KI-OKRs',
    fr: 'Stratégie et OKR avec IA', es: 'Estrategia y OKR con IA', ja: '戦略とAI OKR設計', zh: '战略与 AI OKR',
  },
  'guide.mod3.subtitle': {
    uk: 'Довгострокові цілі, декомпозиція підходів і автопривʼязка задач',
    en: 'Long-term objectives, strategic approaches, and auto-linked tasks',
    pl: 'Długoterminowe cele, podejścia strategiczne i automatyczne powiązanie zadań',
    de: 'Langfristige Ziele, strategische Ansätze und automatisch verknüpfte Aufgaben',
    fr: 'Objectifs à long terme, approches stratégiques et liaison automatique des tâches',
    es: 'Objetivos a largo plazo, enfoques estratégicos y vinculación automática de tareas',
    ja: '長期目標、戦略アプローチの分解、タスクの自動紐付け',
    zh: '长期目标、多维度策略拆解与任务自动关联',
  },
  'guide.mod3.p1': {
    uk: 'Створюйте стратегії через ШІ — модель запропонує 2–3 підходи реалізації, детальні кроки та привʼяже задачі до вашого планера.',
    en: 'Generate strategies with AI — get 2–3 execution approaches, detailed steps, and auto-linked planner tasks.',
    pl: 'Twórz strategie z AI — otrzymaj 2–3 podejścia realizacji, szczegółowe kroki i automatyczne zadania w planerze.',
    de: 'Erstellen Sie Strategien mit KI — erhalten Sie 2–3 Umsetzungsansätze, Schritte und automatisch verknüpfte Planer-Aufgaben.',
    fr: 'Créez des stratégies avec l’IA — obtenez 2–3 approches, des étapes détaillées et des tâches liées au planificateur.',
    es: 'Crea estrategias con IA — recibe 2–3 enfoques, pasos detallados y tareas vinculadas automáticamente al planificador.',
    ja: 'AIで戦略を作成すると、2〜3つの実行アプローチと詳細ステップを提案し、プランナーへ自動連携します。',
    zh: '通过 AI 生成战略方案，可获得 2–3 种实施路径、细化步骤并自动同步到日程任务。',
  },
  'guide.mod3.p2': {
    uk: 'Визначайте ключові результати (KR) та відстежуйте прогрес кожної місії.',
    en: 'Define Key Results (KR) and monitor real progress across every mission.',
    pl: 'Definiuj kluczowe rezultaty (KR) i śledź postęp każdej misji.',
    de: 'Definieren Sie Key Results (KR) und verfolgen Sie den Fortschritt jeder Mission.',
    fr: 'Définissez vos résultats clés (KR) et suivez la progression de chaque mission.',
    es: 'Define resultados clave (KR) y sigue el progreso real de cada misión.',
    ja: '重要結果指標（KR）を設定し、各ミッションの進捗を追跡します。',
    zh: '设定关键结果（KR），实时追踪每项目标的推进进度。',
  },
  'guide.mod3.p3': {
    uk: 'Автопривʼязка оновлює прогрес цілі, щойно ви закриваєте повʼязані задачі дня.',
    en: 'Auto-linking updates goal progress as soon as you complete related daily tasks.',
    pl: 'Automatyczne powiązanie aktualizuje postęp celu od razu po ukończeniu powiązanych zadań.',
    de: 'Die automatische Verknüpfung aktualisiert den Zielfortschritt, sobald Sie zugehörige Tagesaufgaben abschließen.',
    fr: 'La liaison automatique met à jour l’avancement de l’objectif dès que vous terminez les tâches liées.',
    es: 'La vinculación automática actualiza el avance del objetivo en cuanto completas las tareas diarias asociadas.',
    ja: '自動連携により、日々の関連タスクを完了すると目標進捗が自動で更新されます。',
    zh: '自动关联功能会在您完成日常关联任务时同步更新战略目标进度。',
  },
  'guide.mod3.tip': {
    uk: 'Порівнюйте запропоновані ШІ підходи (швидкий, збалансований, системний) перед запуском плану.',
    en: 'Compare AI-suggested approaches (fast, balanced, systemic) before launching your plan.',
    pl: 'Porównaj proponowane przez AI podejścia przed uruchomieniem planu.',
    de: 'Vergleichen Sie die von der KI vorgeschlagenen Ansätze (schnell, ausgewogen, systemisch), bevor Sie starten.',
    fr: 'Comparez les approches proposées par l’IA (rapide, équilibrée, systémique) avant de lancer votre plan.',
    es: 'Compara los enfoques sugeridos por la IA antes de poner en marcha tu plan.',
    ja: '計画を開始する前に、AIが提案する複数アプローチを比較検討しましょう。',
    zh: '在启动计划前，可先对比 AI 提供的不同策略路径。',
  },
  'guide.mod4.title': {
    uk: 'Аналітика та ШІ-звіти DOCX', en: 'Analytics & AI DOCX Reports', pl: 'Analityka i raporty AI DOCX', de: 'Analytik & KI-DOCX-Berichte',
    fr: 'Analytique et rapports DOCX IA', es: 'Analítica e informes DOCX con IA', ja: '分析＆AI DOCXレポート', zh: '数据分析与 AI DOCX 报告',
  },
  'guide.mod4.subtitle': {
    uk: 'Глибокий ШІ-аудит минулого періоду, поради та експорт у Word',
    en: 'Deep AI audit of past performance, actionable advice, and Word export',
    pl: 'Głęboki audyt AI minionego okresu, rekomendacje i eksport do Worda',
    de: 'Tiefgehendes KI-Audit der Vergangenheit, Empfehlungen und Word-Export',
    fr: 'Audit IA approfondi du passé, recommandations concrètes et export Word',
    es: 'Auditoría IA profunda del historial, consejos prácticos y exportación a Word',
    ja: '過去のパフォーマンスのAI詳細監査、アドバイス、Wordレポート出力',
    zh: '深度 AI 历史审计、优化建议与 Word 报告导出',
  },
  'guide.mod4.p1': {
    uk: 'Запускайте ШІ-аналітика, щоб отримати розбір продуктивності, фінансових трендів і конкретні пропозиції розвитку.',
    en: 'Run the AI Analyst to get a breakdown of productivity, financial trends, and concrete growth proposals.',
    pl: 'Uruchom analityka AI, aby uzyskać analizę produktywności, trendów finansowych i konkretne wskazówki.',
    de: 'Starten Sie den KI-Analysten für eine Auswertung von Produktivität, Finanztrends und konkreten Vorschlägen.',
    fr: 'Lancez l’analyste IA pour obtenir une analyse de votre productivité, des tendances financières et des pistes d’action.',
    es: 'Ejecuta el analista IA para obtener un desglose de productividad, tendencias financieras y propuestas concretas.',
    ja: 'AIアナリストを実行すると、生産性や財務トレンドの分析と具体的な改善提案を取得できます。',
    zh: '运行 AI 分析师，即可获取效率与财务趋势剖析以及具体改善建议。',
  },
  'guide.mod4.p2': {
    uk: 'Вивантажуйте комплексний .docx звіт, куди автоматично потрапляють ШІ-пропозиції, аналіз минулого та дорожні напрямки.',
    en: 'Download a comprehensive .docx report featuring AI proposals, historical analysis, and strategic directions.',
    pl: 'Pobierz kompleksowy raport .docx zawierający propozycje AI, analizę przeszłości i kierunki rozwoju.',
    de: 'Laden Sie einen vollständigen .docx-Bericht mit KI-Vorschlägen, Rückblick und strategischen Leitlinien herunter.',
    fr: 'Téléchargez un rapport .docx complet incluant les propositions IA, l’analyse passée et les axes stratégiques.',
    es: 'Descarga un informe .docx completo con propuestas de IA, análisis histórico y líneas estratégicas.',
    ja: 'AI提案・過去分析・方向性を自動収録した総合 .docx レポートをダウンロードできます。',
    zh: '一键导出包含 AI 建议、历史回顾与战略方向的完整 .docx 报告。',
  },
  'guide.mod4.p3': {
    uk: 'Налаштовуйте набір віджетів аналітики під власні KPI.',
    en: 'Customize analytics widgets to match your personal KPIs.',
    pl: 'Dostosuj widżety analityczne do własnych wskaźników KPI.',
    de: 'Passen Sie die Analyse-Widgets an Ihre persönlichen KPIs an.',
    fr: 'Personnalisez les widgets analytiques selon vos propres indicateurs KPI.',
    es: 'Personaliza los widgets de analítica según tus propios KPI.',
    ja: '自分のKPIに合わせて分析ウィジェットをカスタマイズできます。',
    zh: '可根据个人 KPI 自由定制分析面板组件。',
  },
  'guide.mod4.tip': {
    uk: 'Перед завантаженням .docx звіту натисніть «Запустити ШІ-аудит» або система автоматично згенерує ШІ-висновки під час експорту.',
    en: 'Click "Run AI Audit" before exporting, or let the system generate AI insights automatically during .docx export.',
    pl: 'Kliknij «Uruchom audyt AI» przed eksportem lub pozwól systemowi automatycznie wygenerować wnioski AI przy eksporcie.',
    de: 'Klicken Sie vor dem Export auf «KI-Audit starten», oder lassen Sie beim Export automatisch KI-Erkenntnisse erstellen.',
    fr: 'Cliquez sur « Lancer l’audit IA » avant d’exporter, ou laissez le système générer l’analyse lors de l’export .docx.',
    es: 'Pulsa «Ejecutar auditoría IA» antes de exportar, o deja que el sistema genere las conclusiones automáticamente.',
    ja: 'エクスポート前に「AI監査を実行」を押すか、出力時に自動でAI分析を含めることができます。',
    zh: '导出前可点击「运行 AI 审计」，或在生成 .docx 时由系统自动生成 AI 结论。',
  },
  'guide.mod5.title': {
    uk: 'Дизайн, мова та зворотний звʼязок', en: 'Design, Languages & Feedback', pl: 'Wygląd, języki i opinie', de: 'Design, Sprachen & Feedback',
    fr: 'Design, langues et retours', es: 'Diseño, idiomas y comentarios', ja: 'デザイン・多言語・フィードバック', zh: '外观风格、多语言与反馈',
  },
  'guide.mod5.subtitle': {
    uk: 'Персоналізація інтерфейсу, новорічна атмосфера і швидкі пропозиції',
    en: 'Interface personalization, festive atmosphere, and direct feedback',
    pl: 'Personalizacja interfejsu, świąteczna atmosfera i szybkie zgłaszanie uwag',
    de: 'Oberflächenanpassung, festliche Atmosphäre und direktes Feedback',
    fr: 'Personnalisation de l’interface, ambiance festive et retours directs',
    es: 'Personalización visual, ambiente festivo y comentarios directos',
    ja: 'UIのカスタマイズ、ホリデー演出、フィードバック送信',
    zh: '界面个性化、节日氛围开关与意见反馈中心',
  },
  'guide.mod5.p1': {
    uk: 'У Налаштуваннях змінюйте стиль оформлення (Класика, Мінімал, Преміум-блокнот, Новорічний), щільність карток та мову системи.',
    en: 'In Settings, switch visual themes (Classic, Minimal, Editorial, Festive), layout density, and system language.',
    pl: 'W Ustawieniach zmieniaj motywy (Klasyczny, Minimal, Edytorski, Świąteczny), gęstość układu i język systemu.',
    de: 'Wechseln Sie in den Einstellungen Designstile (Klassisch, Minimal, Editorial, Festlich), Layoutdichte und Sprache.',
    fr: 'Dans les Paramètres, changez le thème (Classique, Minimal, Éditorial, Festif), la densité et la langue du système.',
    es: 'En Configuración cambia el tema visual (Clásico, Minimal, Editorial, Festivo), la densidad y el idioma.',
    ja: '設定画面からデザインテーマ（クラシック・ミニマル・エディトリアル・ホリデー）、表示密度、言語を切り替えられます。',
    zh: '在设置中可切换设计风格（经典、极简、手账、节日）、布局密度及系统语言。',
  },
  'guide.mod5.p2': {
    uk: 'Перемикайте святкову новорічну атмосферу (сніжинки, зимові акценти) у будь-який момент.',
    en: 'Toggle the festive winter atmosphere (snowflakes and seasonal accents) anytime.',
    pl: 'Włączaj lub wyłączaj świąteczną atmosferę w dowolnym momencie.',
    de: 'Schalten Sie die festliche Winteratmosphäre jederzeit ein oder aus.',
    fr: 'Activez ou désactivez l’ambiance hivernale festive à tout moment.',
    es: 'Activa o desactiva el ambiente festivo invernal en cualquier momento.',
    ja: 'ホリデー演出（雪の結晶や季節感あるアクセント）はいつでもオン・オフ可能です。',
    zh: '可随时开启或关闭节日雪花与冬日氛围装扮。',
  },
  'guide.mod5.p3': {
    uk: 'У меню «+» вкладка «Відгуки» зберігає ваші ідеї, коментарі та баги, щоб покращувати роботу системи.',
    en: 'In the "+" menu, the Feedback tab records your ideas, comments, and bug reports to keep improving NEXOS.',
    pl: 'W menu «+» zakładka «Opinie» przechowuje Twoje pomysły, komentarze i zgłoszenia błędów.',
    de: 'Im Menü «+» speichert der Tab «Feedback» Ihre Ideen, Kommentare und Fehlerhinweise.',
    fr: 'Dans le menu « + », l’onglet « Avis » conserve vos idées, commentaires et signalements.',
    es: 'En el menú «+», la pestaña «Comentarios» guarda tus ideas, notas y reportes de errores.',
    ja: '「+」メニューの「フィードバック」タブでは、アイデア・コメント・不具合報告をいつでも記録できます。',
    zh: '在「+」菜单的「反馈」选项卡中，可随时记录改进想法、评论与问题反馈。',
  },
  'guide.mod5.tip': {
    uk: 'Повторити цей гайд можна будь-коли через кнопку «?» у верхньому кутку або в Налаштуваннях.',
    en: 'You can reopen this guide anytime via the "?" button at the top or in Settings.',
    pl: 'Możesz ponownie otworzyć ten przewodnik przyciskiem «?» u góry lub w Ustawieniach.',
    de: 'Sie können diesen Guide jederzeit über «?» oben rechts oder in den Einstellungen erneut öffnen.',
    fr: 'Vous pouvez rouvrir ce guide à tout moment via le bouton « ? » en haut ou dans les Paramètres.',
    es: 'Puedes volver a abrir esta guía en cualquier momento con el botón «?» superior o en Configuración.',
    ja: 'このガイドは上部の「?」ボタンや設定画面からいつでも再表示できます。',
    zh: '随时可通过顶部「?」按钮或设置页面重新打开此系统指南。',
  },

  // AI Styles (7 styles)
  'aiStyle.friendly.label': {
    uk: 'Дружній', en: 'Friendly', pl: 'Przyjazny', de: 'Freundlich',
    fr: 'Amical', es: 'Amigable', ja: 'フレンドリー', zh: '友好亲切',
  },
  'aiStyle.friendly.desc': {
    uk: 'Тепла підтримка, мотивація і мʼякі поради',
    en: 'Warm support, encouragement, and gentle advice',
    pl: 'Ciepłe wsparcie, motywacja i życzliwe wskazówki',
    de: 'Warme Unterstützung, Motivation und sanfte Ratschläge',
    fr: 'Soutien chaleureux, motivation et conseils bienveillants',
    es: 'Apoyo cercano, motivación y consejos amables',
    ja: '温かなサポート、励まし、やさしいアドバイス',
    zh: '温暖支持、积极鼓励与温和建议',
  },
  'aiStyle.aggressive.label': {
    uk: 'Агресивний', en: 'Aggressive', pl: 'Agresywny', de: 'Aggressiv',
    fr: 'Agressif', es: 'Agresivo', ja: 'ストイック・厳格', zh: '高压强硬',
  },
  'aiStyle.aggressive.desc': {
    uk: 'Жорсткий натиск без жалю, максимум результату',
    en: 'Relentless push with zero excuses, pure results',
    pl: 'Twarda presja bez litości, maksimum efektów',
    de: 'Harter Druck ohne Ausreden, maximale Ergebnisse',
    fr: 'Pression intense sans excuses, priorité aux résultats',
    es: 'Empuje duro sin excusas, máximo rendimiento',
    ja: '妥協なし・言い訳無用で結果を求める',
    zh: '毫不留情、拒绝借口、全力追求结果',
  },
  'aiStyle.instructive.label': {
    uk: 'Повчальний', en: 'Instructive', pl: 'Pouczający', de: 'Lehrreich',
    fr: 'Pédagogique', es: 'Instructivo', ja: '指導・メンター', zh: '导师教导',
  },
  'aiStyle.instructive.desc': {
    uk: 'Як мудрий наставник: логіка, уроки, методика',
    en: 'Like a wise mentor: clear logic, lessons, and method',
    pl: 'Jak mądry mentor: logika, wnioski i metodyka',
    de: 'Wie ein weiser Mentor: klare Logik, Lektionen und Methodik',
    fr: 'Comme un mentor avisé : logique, leçons et méthode',
    es: 'Como un mentor sabio: lógica clara, lecciones y método',
    ja: '賢明なメンターのように、論理・学び・手法を示す',
    zh: '像智慧导师般讲解逻辑、方法与经验规律',
  },
  'aiStyle.analytical.label': {
    uk: 'Аналітичний', en: 'Analytical', pl: 'Analityczny', de: 'Analytisch',
    fr: 'Analytique', es: 'Analítico', ja: '分析的', zh: '理性分析',
  },
  'aiStyle.analytical.desc': {
    uk: 'Сухі факти, цифри, причинно-наслідкові звʼязки',
    en: 'Hard facts, numbers, and cause-and-effect rigor',
    pl: 'Twarde fakty, liczby i związki przyczynowo-skutkowe',
    de: 'Klare Fakten, Zahlen und präzise Zusammenhänge',
    fr: 'Faits précis, chiffres et relations de cause à effet',
    es: 'Datos concretos, cifras y relaciones causa-efecto',
    ja: '客観的事実、数値、因果関係の厳密な分析',
    zh: '立足客观事实、数据指标与因果逻辑',
  },
  'aiStyle.conversational.label': {
    uk: 'Розмовний', en: 'Conversational', pl: 'Swobodny', de: 'Umgangssprachlich',
    fr: 'Décontracté', es: 'Conversacional', ja: 'カジュアル会話', zh: '轻松口语',
  },
  'aiStyle.conversational.desc': {
    uk: 'Жива невимушена мова, як у чаті з другом',
    en: 'Natural everyday tone, like chatting with a friend',
    pl: 'Naturalny, swobodny ton jak rozmowa ze znajomym',
    de: 'Lockerer Alltagston wie im Chat mit einem Freund',
    fr: 'Ton naturel et fluide, comme une discussion entre amis',
    es: 'Tono natural y cercano, como charlar con un amigo',
    ja: '友人とチャットするような自然な話し言葉',
    zh: '像朋友聊天一样自然轻松的口语交流',
  },
  'aiStyle.gopstop.label': {
    uk: 'Гоп-стоп', en: 'Street Boss', pl: 'Uliczny', de: 'Ghetto-Slang',
    fr: 'Style rue', es: 'Callejero', ja: 'ヤンキー風', zh: '江湖狠话',
  },
  'aiStyle.gopstop.desc': {
    uk: 'Вуличний пацанський тон: коротко, по факту і по понятіях',
    en: 'Blunt street-slang energy: short, raw, straight to the point',
    pl: 'Uliczny luzacki slang: krótko, konkretnie i na temat',
    de: 'Direkter Straßenslang: kurz, knackig, ohne Umschweife',
    fr: 'Argot de rue direct : court, cash et sans détour',
    es: 'Jerga callejera directa: corto, claro y sin rodeos',
    ja: 'ぶっきらぼうなストリート調：短く率直に核心を突く',
    zh: '街头江湖直爽风格：简短直接、不拐弯抹角',
  },
  'aiStyle.director.label': {
    uk: 'Директорський', en: 'Executive', pl: 'Dyrektorski', de: 'Direktor-Stil',
    fr: 'Directeur', es: 'Directivo', ja: 'エグゼクティブ', zh: '高管决策',
  },
  'aiStyle.director.desc': {
    uk: 'Діловий тон керівника: KPI, дедлайни, відповідальність',
    en: 'Executive leadership tone: KPIs, deadlines, accountability',
    pl: 'Ton kadry zarządzającej: KPI, terminy, odpowiedzialność',
    de: 'Führungston auf Chefebene: KPIs, Fristen, Verantwortung',
    fr: 'Ton dirigeant : KPI, échéances et responsabilité',
    es: 'Tono ejecutivo de dirección: KPI, plazos y responsabilidad',
    ja: '経営幹部のビジネス口調：KPI・期限・責任を重視',
    zh: '高管商务风格：聚焦 KPI、期限与执行责任',
  },

  // Currency labels
  'currency.UAH': {
    uk: 'Гривня (₴)', en: 'Hryvnia (₴)', pl: 'Hrywna (₴)', de: 'Hrywnja (₴)',
    fr: 'Hryvnia (₴)', es: 'Grivna (₴)', ja: 'フリヴニャ (₴)', zh: '格里夫纳 (₴)',
  },
  'currency.USD': {
    uk: 'Долар США ($)', en: 'US Dollar ($)', pl: 'Dolar USA ($)', de: 'US-Dollar ($)',
    fr: 'Dollar US ($)', es: 'Dólar USD ($)', ja: '米ドル ($)', zh: '美元 ($)',
  },
  'currency.EUR': {
    uk: 'Євро (€)', en: 'Euro (€)', pl: 'Euro (€)', de: 'Euro (€)',
    fr: 'Euro (€)', es: 'Euro (€)', ja: 'ユーロ (€)', zh: '欧元 (€)',
  },
  'currency.PLN': {
    uk: 'Злотий (zł)', en: 'Zloty (zł)', pl: 'Złoty (zł)', de: 'Zloty (zł)',
    fr: 'Zloty (zł)', es: 'Złoty (zł)', ja: 'ズウォティ (zł)', zh: '兹罗提 (zł)',
  },
  'currency.GBP': {
    uk: 'Фунт (£)', en: 'Pound (£)', pl: 'Funt (£)', de: 'Pfund (£)',
    fr: 'Livre (£)', es: 'Libra (£)', ja: 'ポンド (£)', zh: '英镑 (£)',
  },

  // Built-in Finance Categories & internal transfer labels
  'cat.Продукти': {
    uk: 'Продукти', en: 'Groceries', pl: 'Zakupy spożywcze', de: 'Lebensmittel',
    fr: 'Courses', es: 'Comestibles', ja: '食料品', zh: '食品杂货',
  },
  'cat.Їжа': {
    uk: 'Їжа', en: 'Food', pl: 'Jedzenie', de: 'Essen',
    fr: 'Alimentation', es: 'Comida', ja: '食費', zh: '餐饮食品',
  },
  'cat.Житло': {
    uk: 'Житло', en: 'Housing', pl: 'Mieszkanie', de: 'Wohnen',
    fr: 'Logement', es: 'Vivienda', ja: '住居', zh: '住房',
  },
  'cat.Транспорт': {
    uk: 'Транспорт', en: 'Transport', pl: 'Transport', de: 'Transport',
    fr: 'Transport', es: 'Transporte', ja: '交通', zh: '交通',
  },
  'cat.Розваги': {
    uk: 'Розваги', en: 'Entertainment', pl: 'Rozrywka', de: 'Unterhaltung',
    fr: 'Loisirs', es: 'Entretenimiento', ja: '娯楽', zh: '娱乐',
  },
  'cat.Відпочинок': {
    uk: 'Відпочинок', en: 'Leisure', pl: 'Wypoczynek', de: 'Freizeit',
    fr: 'Loisirs', es: 'Ocio', ja: 'レジャー', zh: '休闲娱乐',
  },
  'cat.Здоровʼя': {
    uk: 'Здоровʼя', en: 'Health', pl: 'Zdrowie', de: 'Gesundheit',
    fr: 'Santé', es: 'Salud', ja: '健康', zh: '健康',
  },
  'cat.Здоров’я': {
    uk: 'Здоров’я', en: 'Health', pl: 'Zdrowie', de: 'Gesundheit',
    fr: 'Santé', es: 'Salud', ja: '健康', zh: '健康',
  },
  'cat.Освіта': {
    uk: 'Освіта', en: 'Education', pl: 'Edukacja', de: 'Bildung',
    fr: 'Éducation', es: 'Educación', ja: '教育', zh: '教育',
  },
  'cat.Одяг': {
    uk: 'Одяг', en: 'Clothing', pl: 'Odzież', de: 'Kleidung',
    fr: 'Vêtements', es: 'Ropa', ja: '衣類', zh: '服饰',
  },
  'cat.Бізнес': {
    uk: 'Бізнес', en: 'Business', pl: 'Biznes', de: 'Business',
    fr: 'Business', es: 'Negocios', ja: 'ビジネス', zh: '商务',
  },
  'cat.Подарунки': {
    uk: 'Подарунки', en: 'Gifts', pl: 'Prezenty', de: 'Geschenke',
    fr: 'Cadeaux', es: 'Regalos', ja: 'ギフト', zh: '礼品',
  },
  'cat.Підписки': {
    uk: 'Підписки', en: 'Subscriptions', pl: 'Subskrypcje', de: 'Abonnements',
    fr: 'Abonnements', es: 'Suscripciones', ja: 'サブスク', zh: '订阅服务',
  },
  'cat.Зарплата': {
    uk: 'Зарплата', en: 'Salary', pl: 'Wynagrodzenie', de: 'Gehalt',
    fr: 'Salaire', es: 'Salario', ja: '給与', zh: '薪资',
  },
  'cat.Фріланс': {
    uk: 'Фріланс', en: 'Freelance', pl: 'Freelance', de: 'Freelance',
    fr: 'Freelance', es: 'Freelance', ja: 'フリーランス', zh: '自由职业',
  },
  'cat.Фриланс': {
    uk: 'Фриланс', en: 'Freelance', pl: 'Freelance', de: 'Freelance',
    fr: 'Freelance', es: 'Freelance', ja: 'フリーランス', zh: '自由职业',
  },
  'cat.Інвестиції': {
    uk: 'Інвестиції', en: 'Investments', pl: 'Inwestycje', de: 'Investitionen',
    fr: 'Investissements', es: 'Inversiones', ja: '投資', zh: '投资收益',
  },
  'cat.Кешбек': {
    uk: 'Кешбек', en: 'Cashback', pl: 'Cashback', de: 'Cashback',
    fr: 'Cashback', es: 'Cashback', ja: 'キャッシュバック', zh: '返现',
  },
  'cat.Інше': {
    uk: 'Інше', en: 'Other', pl: 'Inne', de: 'Sonstiges',
    fr: 'Autre', es: 'Otros', ja: 'その他', zh: '其他',
  },
  'cat.Інший дохід': {
    uk: 'Інший дохід', en: 'Other Income', pl: 'Inny przychód', de: 'Sonstige Einnahmen',
    fr: 'Autre revenu', es: 'Otros ingresos', ja: 'その他の収入', zh: '其他收入',
  },
  'cat.Без категорії': {
    uk: 'Без категорії', en: 'Uncategorized', pl: 'Bez kategorii', de: 'Ohne Kategorie',
    fr: 'Sans catégorie', es: 'Sin categoría', ja: '未分類', zh: '未分类',
  },
  'cat.Переказ між рахунками': {
    uk: 'Переказ між рахунками', en: 'Account Transfer', pl: 'Przelew wewnętrzny', de: 'Kontoübertrag',
    fr: 'Virement interne', es: 'Transferencia entre cuentas', ja: '口座間振替', zh: '账户互转',
  },
  'cat.Перенаправлення': {
    uk: 'Перенаправлення', en: 'Goal Redirect', pl: 'Przekierowanie środków', de: 'Sparziel-Umbuchung',
    fr: 'Réallocation', es: 'Redirección de ahorro', ja: '積立目標振替', zh: '储蓄调拨',
  },
  'cat.Шопінг': {
    uk: 'Шопінг', en: 'Shopping', pl: 'Zakupy', de: 'Shopping',
    fr: 'Shopping', es: 'Compras', ja: 'ショッピング', zh: '购物消费',
  },
  'cat.Інші витрати': {
    uk: 'Інші витрати', en: 'Other Expenses', pl: 'Inne wydatki', de: 'Sonstige Ausgaben',
    fr: 'Autres dépenses', es: 'Otros gastos', ja: 'その他の支出', zh: '其他支出',
  },
  'cat.Податки ФОП': {
    uk: 'Податки ФОП', en: 'FOP Taxes', pl: 'Podatki FOP', de: 'FOP-Steuern',
    fr: 'Impôts FOP', es: 'Impuestos FOP', ja: 'FOP税金', zh: 'FOP 税费',
  },
  'cat.Дохід ФОП': {
    uk: 'Дохід ФОП', en: 'FOP Income', pl: 'Przychód FOP', de: 'FOP-Einnahmen',
    fr: 'Revenu FOP', es: 'Ingresos FOP', ja: 'FOP売上', zh: 'FOP 营业收入',
  },
  'cat.Реклама та сервіси': {
    uk: 'Реклама та сервіси', en: 'Ads & Services', pl: 'Reklama i usługi', de: 'Werbung & Dienste',
    fr: 'Publicité & Services', es: 'Publicidad y servicios', ja: '広告・ツール', zh: '推广与服务',
  },

  // Risk score indicators & levels
  'risk.ind.workload.label': {
    uk: 'Перевантаження часу', en: 'Time Overload', pl: 'Przeciążenie czasu', de: 'Zeitüberlastung',
    fr: 'Surcharge de temps', es: 'Sobrecarga de tiempo', ja: '時間過負荷', zh: '时间过载',
  },
  'risk.ind.workload.desc': {
    uk: '{hours} год заплановано на тиждень', en: '{hours}h scheduled per week', pl: '{hours} godz. zaplanowano na tydzień', de: '{hours} Std./Woche geplant',
    fr: '{hours} h planifiées par semaine', es: '{hours} h planificadas por semana', ja: '週間予定：{hours}時間', zh: '每周已安排 {hours} 小时',
  },
  'risk.ind.habits.label': {
    uk: 'Дисципліна звичок', en: 'Habit Discipline', pl: 'Dyscyplina nawyków', de: 'Gewohnheitsdisziplin',
    fr: 'Discipline des habitudes', es: 'Disciplina de hábitos', ja: '習慣の継続度', zh: '习惯自律度',
  },
  'risk.ind.habits.desc': {
    uk: 'Рівень виконання звичок: {pct}%', en: 'Habit completion rate: {pct}%', pl: 'Poziom realizacji nawyków: {pct}%', de: 'Erfüllungsquote: {pct}%',
    fr: 'Taux d’accomplissement : {pct}%', es: 'Tasa de cumplimiento: {pct}%', ja: '習慣達成率：{pct}%', zh: '习惯完成率：{pct}%',
  },
  'risk.ind.finance.label': {
    uk: 'Фінансова подушка', en: 'Financial Cushion', pl: 'Poduszka finansowa', de: 'Finanzpolster',
    fr: 'Coussin financier', es: 'Colchón financiero', ja: '資金余裕度', zh: '财务缓冲',
  },
  'risk.ind.finance.desc': {
    uk: 'Фінансовий тиск і резерв: {pct}%', en: 'Financial pressure & reserve: {pct}%', pl: 'Presja finansowa i rezerwa: {pct}%', de: 'Finanzdruck & Reserve: {pct}%',
    fr: 'Pression financière et réserve : {pct}%', es: 'Presión financiera y reserva: {pct}%', ja: '財務負担・準備率：{pct}%', zh: '财务压力与储备：{pct}%',
  },
  'risk.ind.goals.label': {
    uk: 'Прогрес цілей', en: 'Goal Progress', pl: 'Postęp celów', de: 'Zielfortschritt',
    fr: 'Avancement des objectifs', es: 'Progreso de objetivos', ja: '目標の進捗', zh: '目标进度',
  },
  'risk.ind.goals.desc': {
    uk: 'Ризик відставання по цілях: {pct}%', en: 'Goal lag risk: {pct}%', pl: 'Ryzyko opóźnienia celów: {pct}%', de: 'Verzögerungsrisiko: {pct}%',
    fr: 'Risque de retard sur objectifs : {pct}%', es: 'Riesgo de retraso en metas: {pct}%', ja: '目標遅延リスク：{pct}%', zh: '目标滞后风险：{pct}%',
  },

  // Dynamic recommendations
  'rec.workload.title': {
    uk: 'Перевантаження тижня', en: 'Weekly Overload', pl: 'Przeciążenie tygodnia', de: 'Wochenüberlastung',
    fr: 'Surcharge hebdomadaire', es: 'Sobrecarga semanal', ja: '週間タスク過多', zh: '本周任务过载',
  },
  'rec.workload.desc': {
    uk: 'Заплановано понад {hours} год роботи цього тижня. Перегляньте пріоритети.',
    en: 'Over {hours}h scheduled this week. Consider reprioritizing tasks.',
    pl: 'Zaplanowano ponad {hours} godz. pracy w tym tygodniu. Przejrzyj priorytety.',
    de: 'Über {hours} Std. Arbeit diese Woche geplant. Prioritäten prüfen.',
    fr: 'Plus de {hours} h prévues cette semaine. Revoyez vos priorités.',
    es: 'Más de {hours} h planificadas esta semana. Revisa tus prioridades.',
    ja: '今週は{hours}時間以上の作業が予定されています。優先度を見直しましょう。',
    zh: '本周已安排超过 {hours} 小时工作，建议重新梳理优先级。',
  },
  'rec.workload.action': {
    uk: 'Відкрити планер', en: 'Open planner', pl: 'Otwórz planer', de: 'Planer öffnen',
    fr: 'Ouvrir le planificateur', es: 'Abrir planificador', ja: 'プランナーを開く', zh: '打开规划器',
  },
  'rec.finance.title': {
    uk: 'Низька норма заощаджень', en: 'Low Savings Rate', pl: 'Niska stopa oszczędności', de: 'Niedrige Sparquote',
    fr: 'Faible taux d’épargne', es: 'Baja tasa de ahorro', ja: '低い貯蓄率', zh: '储蓄率偏低',
  },
  'rec.finance.desc': {
    uk: 'Заощадження менше 15% від доходу. Перевірте витрати за категоріями.',
    en: 'Savings are below 15% of income. Review your category spending.',
    pl: 'Oszczędności poniżej 15% dochodu. Sprawdź wydatki według kategorii.',
    de: 'Ersparnisse unter 15 % des Einkommens. Ausgabenkategorien prüfen.',
    fr: 'L’épargne est inférieure à 15 % des revenus. Vérifiez vos dépenses par catégorie.',
    es: 'El ahorro es inferior al 15 % de los ingresos. Revisa tus gastos por categoría.',
    ja: '貯蓄率が収入の15%未満です。カテゴリ別支出を見直しましょう。',
    zh: '储蓄率低于收入的 15%，建议检查各类别支出。',
  },
  'rec.finance.action': {
    uk: 'Фінанси', en: 'Finance', pl: 'Finanse', de: 'Finanzen',
    fr: 'Finances', es: 'Finanzas', ja: '財務へ', zh: '查看财务',
  },
  'rec.habits.title': {
    uk: 'Серії звичок під загрозою', en: 'Habit Streaks at Risk', pl: 'Serie nawyków zagrożone', de: 'Gewohnheitsserien gefährdet',
    fr: 'Séries d’habitudes menacées', es: 'Rachas de hábitos en riesgo', ja: '習慣の連続記録がピンチ', zh: '习惯连续记录面临中断',
  },
  'rec.habits.desc': {
    uk: '{count} звичок ще не виконано сьогодні. Виділіть 15 хв!',
    en: '{count} habits still pending today. Carve out 15 minutes!',
    pl: '{count} nawyków nie zostało jeszcze wykonanych dziś. Poświęć 15 min!',
    de: '{count} Gewohnheiten heute noch offen. Nehmen Sie sich 15 Minuten!',
    fr: '{count} habitudes restent à faire aujourd’hui. Accordez-y 15 min !',
    es: 'Quedan {count} hábitos pendientes hoy. ¡Dedícales 15 min!',
    ja: '本日未完了の習慣が{count}件あります。15分だけ時間を作りましょう！',
    zh: '今日还有 {count} 项习惯未打卡，抽 15 分钟完成吧！',
  },
  'rec.habits.action': {
    uk: 'До звичок', en: 'Go to habits', pl: 'Do nawyków', de: 'Zu Gewohnheiten',
    fr: 'Voir habitudes', es: 'Ir a hábitos', ja: '習慣を見る', zh: '查看习惯',
  },
  'rec.goals.title': {
    uk: 'Час оновити OKR-прогрес', en: 'Time to Update OKRs', pl: 'Czas zaktualizować OKR', de: 'OKR-Fortschritt aktualisieren',
    fr: 'Mettez à jour vos OKR', es: 'Actualiza el progreso OKR', ja: 'OKRの進捗更新の時期です', zh: '该更新 OKR 进度了',
  },
  'rec.goals.desc': {
    uk: 'Деякі стратегічні цілі очікують на оновлення ключових результатів.',
    en: 'Some strategic objectives are waiting for Key Result updates.',
    pl: 'Niektóre cele strategiczne czekają na aktualizację kluczowych wyników.',
    de: 'Einige strategische Ziele warten auf Aktualisierungen der Schlüsselergebnisse.',
    fr: 'Certains objectifs stratégiques attendent une mise à jour des résultats clés.',
    es: 'Algunos objetivos estratégicos esperan actualización de sus resultados clave.',
    ja: 'いくつかの戦略目標で主要成果（KR）の更新が待たれています。',
    zh: '部分战略目标等待您更新关键结果进度。',
  },
  'rec.goals.action': {
    uk: 'Стратегія', en: 'Strategy', pl: 'Strategia', de: 'Strategie',
    fr: 'Stratégie', es: 'Estrategia', ja: '戦略へ', zh: '查看战略',
  },

  // AppContext Risk & Recommendation engines
  'riskEng.fin.label': {
    uk: 'Фінансовий ризик', en: 'Financial Risk', pl: 'Ryzyko finansowe', de: 'Finanzrisiko',
    fr: 'Risque financier', es: 'Riesgo financiero', ja: '財務リスク', zh: '财务风险',
  },
  'riskEng.fin.desc': {
    uk: 'Норма заощаджень: {rate}%', en: 'Savings rate: {rate}%', pl: 'Stopa oszczędności: {rate}%', de: 'Sparquote: {rate}%',
    fr: 'Taux d’épargne : {rate}%', es: 'Tasa de ahorro: {rate}%', ja: '貯蓄率：{rate}%', zh: '储蓄率：{rate}%',
  },
  'riskEng.prod.label': {
    uk: 'Ризик продуктивності', en: 'Productivity Risk', pl: 'Ryzyko produktywności', de: 'Produktivitätsrisiko',
    fr: 'Risque de productivité', es: 'Riesgo de productividad', ja: '生産性リスク', zh: '效率风险',
  },
  'riskEng.prod.desc': {
    uk: '{count} невиконаних критичних задач', en: '{count} open high-priority tasks', pl: '{count} otwartych pilnych zadań', de: '{count} offene Aufgaben hoher Priorität',
    fr: '{count} tâches critiques en attente', es: '{count} tareas críticas pendientes', ja: '未完了の重要タスク：{count}件', zh: '未完成的高优先级任务：{count} 项',
  },
  'riskEng.hab.label': {
    uk: 'Ризик здоров’я/звичок', en: 'Health & Habits Risk', pl: 'Ryzyko zdrowia i nawyków', de: 'Gesundheits- & Gewohnheitsrisiko',
    fr: 'Risque santé / habitudes', es: 'Riesgo de salud y hábitos', ja: '健康・習慣リスク', zh: '健康与习惯风险',
  },
  'riskEng.hab.desc': {
    uk: '{done} з {total} звичок не виконано', en: '{done} of {total} habits pending', pl: '{done} z {total} nawyków niewykonanych', de: '{done} von {total} Gewohnheiten offen',
    fr: '{done} sur {total} habitudes restantes', es: '{done} de {total} hábitos pendientes', ja: '{total}件中{done}件の習慣が未完了', zh: '{total} 项习惯中有 {done} 项未完成',
  },
  'riskEng.ovl.label': {
    uk: 'Ризик перевантаження', en: 'Overload Risk', pl: 'Ryzyko przeciążenia', de: 'Überlastungsrisiko',
    fr: 'Risque de surcharge', es: 'Riesgo de sobrecarga', ja: '過負荷リスク', zh: '过载风险',
  },
  'riskEng.ovl.desc': {
    uk: '{count} задач на сьогодні', en: '{count} tasks scheduled today', pl: '{count} zadań na dziś', de: '{count} Aufgaben für heute',
    fr: '{count} tâches prévues aujourd’hui', es: '{count} tareas para hoy', ja: '本日のタスク：{count}件', zh: '今日任务：{count} 项',
  },
  'recEng.1.title': {
    uk: 'Перевантаження пріоритетами', en: 'Priority Overload', pl: 'Przeciążenie priorytetami', de: 'Prioritäten-Überlastung',
    fr: 'Surcharge de priorités', es: 'Sobrecarga de prioridades', ja: '優先タスクの過密', zh: '高优先级任务过多',
  },
  'recEng.1.desc': {
    uk: '{count} критичних задач одночасно. Делегуйте або перенесіть мінімум 2 з них.',
    en: '{count} high-priority tasks at once. Delegate or reschedule at least 2 of them.',
    pl: '{count} pilnych zadań naraz. Oddeleguj lub przełóż minimum 2 z nich.',
    de: '{count} kritische Aufgaben gleichzeitig. Delegieren oder verschieben Sie mindestens 2 davon.',
    fr: '{count} tâches critiques simultanées. Déléguez ou reportez-en au moins 2.',
    es: '{count} tareas críticas a la vez. Delega o pospón al menos 2 de ellas.',
    ja: '重要タスクが{count}件重なっています。最低2件は委任または延期しましょう。',
    zh: '同时存在 {count} 项紧急任务，建议委派或延后至少 2 项。',
  },
  'recEng.1.action': {
    uk: 'Переглянути задачі', en: 'Review tasks', pl: 'Przejrzyj zadania', de: 'Aufgaben prüfen',
    fr: 'Voir les tâches', es: 'Ver tareas', ja: 'タスクを見る', zh: '查看任务',
  },
  'recEng.2.title': {
    uk: 'Низька норма заощаджень', en: 'Low Savings Rate', pl: 'Niska stopa oszczędności', de: 'Niedrige Sparquote',
    fr: 'Faible taux d’épargne', es: 'Baja tasa de ahorro', ja: '貯蓄率の低下', zh: '储蓄率偏低',
  },
  'recEng.2.desc': {
    uk: 'Поточна: {rate}%. Ціль — мінімум 20%. Перегляньте великі категорії витрат.',
    en: 'Current: {rate}%. Target is at least 20%. Review your top spending categories.',
    pl: 'Aktualna: {rate}%. Cel to min. 20%. Przejrzyj główne kategorie wydatków.',
    de: 'Aktuell: {rate}%. Ziel: mind. 20 %. Prüfen Sie Ihre größten Ausgabenkategorien.',
    fr: 'Actuel : {rate}%. Objectif : 20 % min. Analysez vos principales dépenses.',
    es: 'Actual: {rate}%. Meta: mínimo 20 %. Revisa tus categorías de mayor gasto.',
    ja: '現在：{rate}%。目標は最低20%です。大きな支出カテゴリを見直しましょう。',
    zh: '当前：{rate}%。目标至少 20%，建议检查大额支出分类。',
  },
  'recEng.2.action': {
    uk: 'Відкрити фінанси', en: 'Open finance', pl: 'Otwórz finanse', de: 'Finanzen öffnen',
    fr: 'Ouvrir finances', es: 'Abrir finanzas', ja: '財務を開く', zh: '打开财务',
  },
  'recEng.3.title': {
    uk: 'Серія під загрозою', en: 'Streak at Risk', pl: 'Seria zagrożona', de: 'Serie gefährdet',
    fr: 'Série menacée', es: 'Racha en riesgo', ja: '連続記録が途切れそう', zh: '连续打卡濒临中断',
  },
  'recEng.3.desc': {
    uk: '«{name}» (серія {streak} дн.) ще не виконано сьогодні.',
    en: '"{name}" ({streak}-day streak) is still pending today.',
    pl: '«{name}» (seria {streak} dn.) nie zostało jeszcze dziś wykonane.',
    de: '«{name}» ({streak} Tage Serie) ist heute noch offen.',
    fr: '« {name} » (série de {streak} j.) n’est pas encore validé aujourd’hui.',
    es: '«{name}» (racha de {streak} d.) aún está pendiente hoy.',
    ja: '「{name}」（{streak}日連続）が本日まだ未完了です。',
    zh: '「{name}」（已连续 {streak} 天）今日尚未打卡。',
  },
  'recEng.3.action': {
    uk: 'Відкрити звички', en: 'Open habits', pl: 'Otwórz nawyki', de: 'Gewohnheiten öffnen',
    fr: 'Voir habitudes', es: 'Abrir hábitos', ja: '習慣を開く', zh: '查看习惯',
  },
  'recEng.4.title': {
    uk: 'Відмінна фінансова дисципліна', en: 'Strong Financial Discipline', pl: 'Świetna dyscyplina finansowa', de: 'Starke Finanzdisziplin',
    fr: 'Excellente discipline financière', es: 'Gran disciplina financiera', ja: '優れた財務規律', zh: '优秀的财务自律',
  },
  'recEng.4.desc': {
    uk: 'Норма заощаджень {rate}%. Розгляньте інвестування надлишку.',
    en: 'Savings rate is {rate}%. Consider investing the surplus.',
    pl: 'Stopa oszczędności to {rate}%. Rozważ inwestowanie nadwyżki.',
    de: 'Sparquote liegt bei {rate}%. Ziehen Sie eine Investition des Überschusses in Betracht.',
    fr: 'Taux d’épargne de {rate}%. Envisagez d’investir l’excédent.',
    es: 'Tasa de ahorro del {rate}%. Considera invertir el excedente.',
    ja: '貯蓄率{rate}%！余剰資金の投資運用も検討してみてください。',
    zh: '储蓄率高达 {rate}%，可考虑将结余资金用于投资增值。',
  },
  'recEng.5.title': {
    uk: 'Низький рівень виконання', en: 'Low Completion Rate', pl: 'Niski poziom wykonania', de: 'Niedrige Abschlussquote',
    fr: 'Faible taux d’achèvement', es: 'Baja tasa de cumplimiento', ja: 'タスク完了率が低め', zh: '任务完成率偏低',
  },
  'recEng.5.desc': {
    uk: '{rate}% задач виконано. Спробуйте техніку «їж жабу» — почніть з найважливішої.',
    en: '{rate}% of tasks done. Try "eat the frog" — start with your single most important task.',
    pl: 'Ukończono {rate}% zadań. Zacznij dzień od najważniejszego zadania.',
    de: '{rate}% erledigt. Starten Sie mit der wichtigsten Aufgabe zuerst.',
    fr: '{rate}% accomplies. Commencez par la tâche la plus importante en premier.',
    es: '{rate}% completadas. Empieza primero por la tarea más importante.',
    ja: '完了率{rate}%です。最重要タスクから先に取り掛かってみましょう。',
    zh: '任务完成率为 {rate}%。建议先处理最核心的一件事。',
  },
  'recEng.5.action': {
    uk: 'До планера', en: 'To planner', pl: 'Do planera', de: 'Zum Planer',
    fr: 'Planificateur', es: 'Al planificador', ja: 'プランナーへ', zh: '前往规划',
  },
  'recEng.6.title': {
    uk: 'Ціль накопичення відстає', en: 'Savings Goal Behind Pace', pl: 'Cel oszczędnościowy opóźniony', de: 'Sparziel im Rückstand',
    fr: 'Objectif d’épargne en retard', es: 'Meta de ahorro rezagada', ja: '貯蓄目標に遅れ', zh: '储蓄目标进度滞后',
  },
  'recEng.6.desc': {
    uk: '«{title}» — лише {pct}% від цілі. Збільшіть щомісячний внесок.',
    en: '"{title}" is only at {pct}% of target. Increase your monthly contribution.',
    pl: '«{title}» ma dopiero {pct}% celu. Zwiększ miesięczną wpłatę.',
    de: '«{title}» liegt erst bei {pct}%. Erhöhen Sie die monatliche Einzahlung.',
    fr: '« {title} » n’est qu’à {pct}%. Augmentez votre versement mensuel.',
    es: '«{title}» está solo al {pct}%. Aumenta el aporte mensual.',
    ja: '「{title}」は目標の{pct}%です。毎月の積立額を増やしましょう。',
    zh: '「{title}」目前仅完成 {pct}%，建议适当提高每月定投/储蓄额。',
  },
  'recEng.6.action': {
    uk: 'Фінанси', en: 'Finance', pl: 'Finanse', de: 'Finanzen',
    fr: 'Finances', es: 'Finanzas', ja: '財務へ', zh: '查看财务',
  },

  // History page extras
  'history.recordCount': {
    uk: '{count} записів', en: '{count} entries', pl: '{count} wpisów', de: '{count} Einträge',
    fr: '{count} entrées', es: '{count} registros', ja: '{count}件の記録', zh: '{count} 条记录',
  },
  'history.helpDesc': {
    uk: 'Повна хронологія ваших дій у системі: створені та виконані задачі, фінансові операції, звички та системні події.',
    en: 'Complete timeline of your actions: created and completed tasks, financial operations, habits, and system events.',
    pl: 'Pełna oś czasu Twoich działań w systemie: zadania, operacje finansowe, nawyki i zdarzenia systemowe.',
    de: 'Vollständige Chronik Ihrer Aktionen: erstellte/erledigte Aufgaben, Finanzbuchungen, Gewohnheiten und Systemereignisse.',
    fr: 'Chronologie complète de vos actions : tâches, opérations financières, habitudes et événements système.',
    es: 'Cronología completa de tus acciones: tareas, operaciones financieras, hábitos y eventos del sistema.',
    ja: 'タスクの作成・完了、財務取引、習慣、システムイベントの全履歴を確認できます。',
    zh: '完整记录您在系统中的所有操作时间线：任务、财务、习惯及系统事件。',
  },
  'history.emptyFiltered': {
    uk: 'Нічого не знайдено за вашим фільтром', en: 'Nothing matched your filter', pl: 'Brak wyników dla wybranego filtra', de: 'Keine Einträge für diesen Filter',
    fr: 'Aucun élément pour ce filtre', es: 'No hay resultados para este filtro', ja: '条件に一致する記録はありません', zh: '没有符合筛选条件的记录',
  },

  // Notifications page extras
  'notif.unreadCount': {
    uk: '{count} непрочитаних', en: '{count} unread', pl: '{count} nieprzeczytanych', de: '{count} ungelesen',
    fr: '{count} non lues', es: '{count} sin leer', ja: '{count}件の未読', zh: '{count} 条未读',
  },
  'notif.helpDesc': {
    uk: 'Центр важливих повідомлень про бюджети, дедлайни цілей, нагадування по звичках та системні попередження.',
    en: 'Center for important alerts on budgets, goal deadlines, habit reminders, and system warnings.',
    pl: 'Centrum ważnych powiadomień o budżecie, terminach celów, nawykach i ostrzeżeniach systemowych.',
    de: 'Zentrale für wichtige Hinweise zu Budgets, Zielfristen, Gewohnheiten und Systemwarnungen.',
    fr: 'Centre des alertes importantes : budgets, échéances, rappels d’habitudes et alertes système.',
    es: 'Centro de alertas sobre presupuestos, plazos de metas, hábitos y avisos del sistema.',
    ja: '予算アラート、目標期限、習慣リマインダー、システム警告の通知センター。',
    zh: '集中接收预算提醒、目标截止、习惯打卡和系统警告消息。',
  },
  'notif.deleteTooltip': {
    uk: 'Видалити', en: 'Delete', pl: 'Usuń', de: 'Löschen',
    fr: 'Supprimer', es: 'Eliminar', ja: '削除', zh: '删除',
  },

  // ExportData page extras
  'export.subtitle': {
    uk: 'ШІ-звіт (.docx), резервна копія та перенесення даних',
    en: 'AI report (.docx), backup, and data migration',
    pl: 'Raport AI (.docx), kopia zapasowa i migracja danych',
    de: 'KI-Bericht (.docx), Backup und Datenübertragung',
    fr: 'Rapport IA (.docx), sauvegarde et migration des données',
    es: 'Informe IA (.docx), copia de seguridad y migración',
    ja: 'AIレポート (.docx)、バックアップとデータ移行',
    zh: 'AI 报告 (.docx)、数据备份与迁移',
  },
  'export.helpDesc': {
    uk: 'Згенеруйте аналітичний .docx звіт із ШІ-порадами, зробіть JSON-резервну копію всіх модулів або завантажте CSV таблицю фінансів.',
    en: 'Generate an analytical .docx report with AI advice, back up all modules in JSON, or export a finance CSV table.',
    pl: 'Wygeneruj raport analityczny .docx ze wskazówkami AI, utwórz kopię JSON wszystkich modułów lub wyeksportuj CSV finansów.',
    de: 'Erstellen Sie einen .docx-Analysebericht mit KI-Tipps, sichern Sie alle Module als JSON oder exportieren Sie Finanzen als CSV.',
    fr: 'Générez un rapport .docx avec conseils IA, sauvegardez tous les modules en JSON ou exportez les finances en CSV.',
    es: 'Genera un informe .docx con consejos IA, crea una copia JSON de todos los módulos o exporta finanzas en CSV.',
    ja: 'AI助言付きの .docx 分析レポート作成、全モジュールのJSONバックアップ、財務CSV出力が可能です。',
    zh: '可生成带 AI 建议的 .docx 分析报告、备份全部模块的 JSON 文件，或导出财务 CSV 表格。',
  },
  'export.docxTitle': {
    uk: 'Аналітичний звіт з ШІ-висновками (.docx)',
    en: 'Analytical report with AI insights (.docx)',
    pl: 'Raport analityczny z wnioskami AI (.docx)',
    de: 'Analysebericht mit KI-Erkenntnissen (.docx)',
    fr: 'Rapport analytique avec synthèse IA (.docx)',
    es: 'Informe analítico con conclusiones IA (.docx)',
    ja: 'AI分析付き総合レポート (.docx)',
    zh: '含 AI 洞察的分析报告 (.docx)',
  },
  'export.docxDesc': {
    uk: 'Повноцінний Word-документ з KPI продуктивності, фінансів, звичок, аналізом минулого періоду, пропозиціями та напрямками від ШІ.',
    en: 'Full Word document with productivity, finance, and habit KPIs, past-period analysis, AI proposals, and strategic directions.',
    pl: 'Pełny dokument Word ze wskaźnikami KPI produktywności, finansów i nawyków, analizą przeszłości oraz propozycjami AI.',
    de: 'Vollständiges Word-Dokument mit Produktivitäts-, Finanz- und Gewohnheits-KPIs, Rückblick sowie KI-Vorschlägen.',
    fr: 'Document Word complet avec KPI de productivité, finances, habitudes, analyse passée et recommandations IA.',
    es: 'Documento Word completo con KPI de productividad, finanzas y hábitos, análisis histórico y propuestas de IA.',
    ja: '生産性・財務・習慣KPI、過去の分析、AI提案・戦略方針をまとめたWord文書。',
    zh: '包含效率、财务、习惯 KPI、历史期分析与 AI 发展建议的完整 Word 文档。',
  },
  'export.docxBtn': {
    uk: 'Завантажити ШІ-звіт (.docx)', en: 'Download AI Report (.docx)', pl: 'Pobierz raport AI (.docx)', de: 'KI-Bericht laden (.docx)',
    fr: 'Télécharger rapport IA (.docx)', es: 'Descargar informe IA (.docx)', ja: 'AIレポートを保存 (.docx)', zh: '下载 AI 报告 (.docx)',
  },
  'export.docxGenerating': {
    uk: 'Формується ШІ-звіт...', en: 'Generating AI report...', pl: 'Generowanie raportu AI...', de: 'KI-Bericht wird erstellt...',
    fr: 'Génération du rapport IA...', es: 'Generando informe IA...', ja: 'AIレポートを作成中...', zh: '正在生成 AI 报告...',
  },
  'export.jsonTitle': {
    uk: 'Повна резервна копія (JSON)', en: 'Full backup (JSON)', pl: 'Pełna kopia zapasowa (JSON)', de: 'Vollständiges Backup (JSON)',
    fr: 'Sauvegarde complète (JSON)', es: 'Copia de seguridad completa (JSON)', ja: '完全バックアップ (JSON)', zh: '完整数据备份 (JSON)',
  },
  'export.jsonDesc': {
    uk: 'Містить задачі, події, звички, транзакції, рахунки, цілі, фокус-сесії, відгуки та налаштування.',
    en: 'Includes tasks, events, habits, transactions, accounts, goals, focus sessions, feedback, and settings.',
    pl: 'Zawiera zadania, wydarzenia, nawyki, transakcje, konta, cele, sesje fokusu, opinie i ustawienia.',
    de: 'Enthält Aufgaben, Termine, Gewohnheiten, Transaktionen, Konten, Ziele, Fokussitzungen, Feedback und Einstellungen.',
    fr: 'Contient tâches, événements, habitudes, transactions, comptes, objectifs, sessions focus, avis et paramètres.',
    es: 'Incluye tareas, eventos, hábitos, transacciones, cuentas, objetivos, sesiones de enfoque, feedback y ajustes.',
    ja: 'タスク、予定、習慣、取引、口座、目標、集中セッション、フィードバック、設定をすべて含みます。',
    zh: '包含任务、事件、习惯、交易、账户、目标、专注记录、反馈和系统设置。',
  },
  'export.jsonBtn': {
    uk: 'Завантажити JSON', en: 'Download JSON', pl: 'Pobierz JSON', de: 'JSON herunterladen',
    fr: 'Télécharger JSON', es: 'Descargar JSON', ja: 'JSONをダウンロード', zh: '下载 JSON',
  },
  'export.csvTitle': {
    uk: 'Таблиця фінансових операцій (CSV)', en: 'Financial transactions table (CSV)', pl: 'Tabela operacji finansowych (CSV)', de: 'Finanztransaktionen-Tabelle (CSV)',
    fr: 'Tableau des opérations financières (CSV)', es: 'Tabla de operaciones financieras (CSV)', ja: '財務取引テーブル (CSV)', zh: '财务交易明细表 (CSV)',
  },
  'export.csvDesc': {
    uk: 'Зручно відкривається в Excel або Google Таблицях ({count} записів).',
    en: 'Opens cleanly in Excel or Google Sheets ({count} records).',
    pl: 'Łatwo otwiera się w Excelu lub Arkuszach Google ({count} rekordów).',
    de: 'Lässt sich problemlos in Excel oder Google Tabellen öffnen ({count} Einträge).',
    fr: 'S’ouvre facilement dans Excel ou Google Sheets ({count} enregistrements).',
    es: 'Se abre fácilmente en Excel o Google Sheets ({count} registros).',
    ja: 'ExcelやGoogleスプレッドシートでそのまま開けます（{count}件）。',
    zh: '可在 Excel 或 Google 表格中直接打开（共 {count} 条）。',
  },
  'export.csvBtn': {
    uk: 'Завантажити CSV', en: 'Download CSV', pl: 'Pobierz CSV', de: 'CSV herunterladen',
    fr: 'Télécharger CSV', es: 'Descargar CSV', ja: 'CSVをダウンロード', zh: '下载 CSV',
  },
  'export.restoreTitle': {
    uk: 'Відновити з резервної копії (JSON)', en: 'Restore from backup (JSON)', pl: 'Przywróć z kopii (JSON)', de: 'Aus Backup wiederherstellen (JSON)',
    fr: 'Restaurer depuis une sauvegarde (JSON)', es: 'Restaurar desde copia (JSON)', ja: 'バックアップから復元 (JSON)', zh: '从备份恢复 (JSON)',
  },
  'export.restoreDesc': {
    uk: 'Оберіть файл .json, створений раніше через NEXOS, щоб відновити дані.',
    en: 'Select a .json backup previously exported from NEXOS to restore your data.',
    pl: 'Wybierz plik .json wyeksportowany wcześniej z NEXOS, aby przywrócić dane.',
    de: 'Wählen Sie eine zuvor aus NEXOS exportierte .json-Datei zur Wiederherstellung.',
    fr: 'Sélectionnez un fichier .json exporté depuis NEXOS pour restaurer vos données.',
    es: 'Selecciona un archivo .json exportado previamente desde NEXOS para restaurar los datos.',
    ja: '以前にNEXOSから出力した .json ファイルを選択してデータを復元します。',
    zh: '选择之前从 NEXOS 导出的 .json 文件即可恢复数据。',
  },
  'export.restoreBtn': {
    uk: 'Вибрати JSON-файл', en: 'Choose JSON file', pl: 'Wybierz plik JSON', de: 'JSON-Datei wählen',
    fr: 'Choisir un fichier JSON', es: 'Elegir archivo JSON', ja: 'JSONファイルを選択', zh: '选择 JSON 文件',
  },
  'export.restoreOk': {
    uk: 'Дані успішно відновлено з резервної копії!', en: 'Data restored successfully from backup!', pl: 'Dane przywrócono pomyślnie z kopii!', de: 'Daten erfolgreich aus Backup wiederhergestellt!',
    fr: 'Données restaurées avec succès !', es: '¡Datos restaurados con éxito!', ja: 'バックアップからデータを復元しました！', zh: '已成功从备份恢复数据！',
  },
  'export.restoreErr': {
    uk: 'Некоректний формат резервної копії.', en: 'Invalid backup file format.', pl: 'Nieprawidłowy format pliku kopii zapasowej.', de: 'Ungültiges Backup-Dateiformat.',
    fr: 'Format de sauvegarde invalide.', es: 'Formato de copia de seguridad no válido.', ja: 'バックアップファイルの形式が正しくありません。', zh: '备份文件格式无效。',
  },
  'export.statEvents': {
    uk: 'Подій', en: 'Events', pl: 'Wydarzeń', de: 'Termine',
    fr: 'Événements', es: 'Eventos', ja: 'イベント', zh: '日程',
  },
  'export.statAccounts': {
    uk: 'Рахунків', en: 'Accounts', pl: 'Kont', de: 'Konten',
    fr: 'Comptes', es: 'Cuentas', ja: '口座', zh: '账户',
  },
  'export.docxPageTitle': {
    uk: 'Експорт аналітики (.docx)', en: 'Analytics Export (.docx)', pl: 'Eksport analityki (.docx)', de: 'Analytik-Export (.docx)',
    fr: 'Export analytique (.docx)', es: 'Exportar analítica (.docx)', ja: '分析エクスポート (.docx)', zh: '分析报告导出 (.docx)',
  },
  'export.docxCardTitle': {
    uk: 'Аналітичний звіт у Word (.docx)', en: 'Word Analytics Report (.docx)', pl: 'Raport analityczny Word (.docx)', de: 'Word-Analysebericht (.docx)',
    fr: 'Rapport analytique Word (.docx)', es: 'Informe analítico Word (.docx)', ja: 'Word分析レポート (.docx)', zh: 'Word 综合分析报告 (.docx)',
  },
  'export.docxCardDesc': {
    uk: 'Повний звіт із таблицями, критичними точками, недоліками та порадами ШІ',
    en: 'Complete report with tables, critical points, gaps, and AI advice',
    pl: 'Pełny raport z tabelami, punktami krytycznymi, brakami i radami AI',
    de: 'Vollständiger Bericht mit Tabellen, kritischen Punkten, Lücken und KI-Tipps',
    fr: 'Rapport complet avec tableaux, points critiques, lacunes et conseils IA',
    es: 'Informe completo con tablas, puntos críticos, brechas y consejos IA',
    ja: '表・重要課題・改善点・AIアドバイスをまとめた完全レポート',
    zh: '包含统计表格、关键问题、改进短板与 AI 建议的完整报告',
  },
  'export.statTasks': {
    uk: 'Задач', en: 'Tasks', pl: 'Zadań', de: 'Aufgaben',
    fr: 'Tâches', es: 'Tareas', ja: 'タスク', zh: '任务',
  },
  'export.statHabits': {
    uk: 'Звичок', en: 'Habits', pl: 'Nawyków', de: 'Gewohnheiten',
    fr: 'Habitudes', es: 'Hábitos', ja: '習慣', zh: '习惯',
  },
  'export.statOps': {
    uk: 'Операцій', en: 'Operations', pl: 'Operacji', de: 'Buchungen',
    fr: 'Opérations', es: 'Operaciones', ja: '取引', zh: '交易',
  },
  'export.statMissions': {
    uk: 'Місій / цілей', en: 'Missions / goals', pl: 'Misji / celów', de: 'Missionen / Ziele',
    fr: 'Missions / objectifs', es: 'Misiones / metas', ja: 'ミッション・目標', zh: '战略目标',
  },
  'export.btnAiDocx': {
    uk: 'Згенерувати ШІ-аудит і завантажити .docx', en: 'Generate AI audit & download .docx', pl: 'Wygeneruj audyt AI i pobierz .docx', de: 'KI-Audit erstellen & .docx laden',
    fr: 'Générer audit IA & télécharger .docx', es: 'Generar auditoría IA y descargar .docx', ja: 'AI監査を生成して .docx を保存', zh: '生成 AI 审计并下载 .docx',
  },
  'export.btnAiDocxLoading': {
    uk: 'ШІ формує аналітику та .docx...', en: 'AI is generating analytics & .docx...', pl: 'AI tworzy analitykę i .docx...', de: 'KI erstellt Analytik & .docx...',
    fr: 'L’IA génère l’analyse et .docx...', es: 'La IA genera el informe .docx...', ja: 'AIが分析と .docx を作成中...', zh: 'AI 正在生成分析与 .docx...',
  },
  'export.btnStatsDocx': {
    uk: 'Завантажити .docx зі статистикою (без ШІ)', en: 'Download .docx with stats (no AI)', pl: 'Pobierz .docx ze statystykami (bez AI)', de: 'Statistik-.docx laden (ohne KI)',
    fr: 'Télécharger .docx statistiques (sans IA)', es: 'Descargar .docx de estadísticas (sin IA)', ja: '統計のみの .docx をダウンロード', zh: '仅下载统计报告 .docx（不含 AI）',
  },
  'export.toastAiOk': {
    uk: 'Аналітичний звіт .docx із ШІ-аудитом завантажено', en: 'AI analytics .docx report downloaded', pl: 'Pobrano raport analityczny .docx z AI', de: 'KI-Analysebericht .docx heruntergeladen',
    fr: 'Rapport analytique .docx avec IA téléchargé', es: 'Informe analítico .docx con IA descargado', ja: 'AI監査付き .docx レポートを保存しました', zh: '已下载含 AI 审计的 .docx 分析报告',
  },
  'export.toastStatsOk': {
    uk: 'Статистичний звіт .docx завантажено', en: 'Statistics .docx report downloaded', pl: 'Pobrano raport statystyczny .docx', de: 'Statistikbericht .docx heruntergeladen',
    fr: 'Rapport statistique .docx téléchargé', es: 'Informe estadístico .docx descargado', ja: '統計レポート .docx を保存しました', zh: '已下载统计报告 .docx',
  },
  'export.errBuild': {
    uk: 'Не вдалося сформувати звіт .docx', en: 'Failed to build .docx report', pl: 'Nie udało się utworzyć raportu .docx', de: '.docx-Bericht konnte nicht erstellt werden',
    fr: 'Échec de génération du rapport .docx', es: 'No se pudo generar el informe .docx', ja: '.docx レポートの作成に失敗しました', zh: '生成 .docx 报告失败',
  },
  'export.lastAiTitle': {
    uk: 'Останній ШІ-висновок', en: 'Latest AI Summary', pl: 'Ostatnie podsumowanie AI', de: 'Letztes KI-Fazit',
    fr: 'Dernier bilan IA', es: 'Última conclusión IA', ja: '最新のAI総括', zh: '最近一次 AI 审计结论',
  },

  'notif.helpTitle': {
    uk: 'Центр сповіщень', en: 'Notification Center', pl: 'Centrum powiadomień', de: 'Benachrichtigungszentrum',
    fr: 'Centre de notifications', es: 'Centro de notificaciones', ja: '通知センター', zh: '通知中心',
  },
  'notif.settingsBtn': {
    uk: 'Параметри', en: 'Preferences', pl: 'Preferencje', de: 'Optionen',
    fr: 'Préférences', es: 'Opciones', ja: '設定', zh: '偏好设置',
  },
  'notif.emptyType': {
    uk: 'Немає сповіщень цього типу', en: 'No notifications of this type', pl: 'Brak powiadomień tego typu', de: 'Keine Benachrichtigungen dieses Typs',
    fr: 'Aucune notification de ce type', es: 'No hay notificaciones de este tipo', ja: 'この種類の通知はありません', zh: '暂无此类型的通知',
  },
  'notif.allCleanTitle': {
    uk: 'Все чисто!', en: 'All clear!', pl: 'Wszystko czysto!', de: 'Alles erledigt!',
    fr: 'Tout est calme !', es: '¡Todo al día!', ja: '通知はありません！', zh: '暂无新通知！',
  },
  'notif.allCleanDesc': {
    uk: 'Наразі немає нових сповіщень. Система моніторить ваші показники та сповістить при відхиленнях.',
    en: 'No new notifications right now. NEXOS monitors your metrics and alerts you on key changes.',
    pl: 'Brak nowych powiadomień. System monitoruje wskaźniki i poinformuje Cię o ważnych zmianach.',
    de: 'Derzeit keine neuen Hinweise. NEXOS überwacht Ihre Kennzahlen und warnt bei Abweichungen.',
    fr: 'Aucune nouvelle notification. Le système surveille vos indicateurs et vous alerte en cas d’écart.',
    es: 'No hay notificaciones nuevas. El sistema vigila tus métricas y te avisa ante cambios.',
    ja: '新しい通知はありません。指標に変化があれば自動でお知らせします。',
    zh: '目前没有新通知，系统会持续监测您的各项指标并在出现异常时提醒。',
  },

  'history.helpTitle': {
    uk: 'Журнал активності', en: 'Activity Log', pl: 'Dziennik aktywności', de: 'Aktivitätsprotokoll',
    fr: 'Journal d’activité', es: 'Registro de actividad', ja: 'アクティビティ履歴', zh: '活动日志',
  },
  'history.eventsCount': {
    uk: '{count} подій', en: '{count} events', pl: '{count} zdarzeń', de: '{count} Ereignisse',
    fr: '{count} événements', es: '{count} eventos', ja: '{count}件のイベント', zh: '{count} 条记录',
  },
  'history.searchPlaceholder': {
    uk: 'Пошук по історії...', en: 'Search history...', pl: 'Szukaj w historii...', de: 'Verlauf durchsuchen...',
    fr: 'Rechercher dans l’historique...', es: 'Buscar en el historial...', ja: '履歴を検索...', zh: '搜索活动记录...',
  },

  // Layout specifics
  'layout.festiveMode': {
    uk: '❄️ Святковий режим', en: '❄️ Festive mode', pl: '❄️ Tryb świąteczny', de: '❄️ Festtagsmodus',
    fr: '❄️ Mode festif', es: '❄️ Modo festivo', ja: '❄️ ホリデーモード', zh: '❄️ 节日模式',
  },
  'layout.personalOs': {
    uk: 'Персональна система', en: 'Personal system', pl: 'System osobisty', de: 'Persönliches System',
    fr: 'Système personnel', es: 'Sistema personal', ja: 'パーソナルシステム', zh: '个人操作系统',
  },
  'layout.navHelpTitle': {
    uk: 'Навігація NEXOS', en: 'NEXOS Navigation', pl: 'Nawigacja NEXOS', de: 'NEXOS-Navigation',
    fr: 'Navigation NEXOS', es: 'Navegación NEXOS', ja: 'NEXOS ナビゲーション', zh: 'NEXOS 导航说明',
  },
  'layout.navHelpDesc': {
    uk: 'Бічна панель дозволяє перемикатися між модулями системи, запускати єдиного ШІ-асистента, командне меню «+» та інтерактивний гайд.',
    en: 'Switch between system modules, launch the unified AI Assistant, open the "+" command menu, or view the interactive guide.',
    pl: 'Przełączaj się między modułami, uruchamiaj asystenta AI, menu «+» i interaktywny przewodnik.',
    de: 'Wechseln Sie zwischen Modulen, starten Sie den KI-Assistenten, das «+»-Menü oder den interaktiven Guide.',
    fr: 'Naviguez entre les modules, lancez l’assistant IA, le menu « + » ou le guide interactif.',
    es: 'Cambia entre módulos, abre el asistente IA, el menú «+» o la guía interactiva.',
    ja: '各モジュールの移動、統合AIアシスタント、「+」メニュー、ガイドをここから開けます。',
    zh: '切换各大模块、打开统一 AI 助手、「+」快捷菜单及交互指南。',
  },
  'layout.navHelpTip': {
    uk: 'Використовуйте «Меню +» для створення елементів, швидкого керування днем або надсилання ідей і зауважень.',
    en: 'Use the "+" Menu to create items, manage today quickly, or submit ideas and feedback.',
    pl: 'Użyj «Menu +», aby tworzyć elementy, szybko zarządzać dniem lub przesyłać uwagi.',
    de: 'Nutzen Sie «Menü +» für Schnellerstellung, Tagessteuerung oder Feedback.',
    fr: 'Utilisez le « Menu + » pour créer, piloter votre journée ou envoyer vos avis.',
    es: 'Usa el «Menú +» para crear elementos, gestionar tu día o enviar comentarios.',
    ja: '「+」メニューから項目の作成、今日の操作、フィードバック送信ができます。',
    zh: '使用「+」菜单快速新建事项、控制今日进展或提交反馈意见。',
  },
  'layout.aiBannerDesc': {
    uk: 'Текст / голос, фото чеку (з обрізкою) та нотатки з блокнота в одному місці',
    en: 'Text / voice, receipt photos (with crop), and notebook scans in one place',
    pl: 'Tekst / głos, zdjęcia paragonów (z kadrowaniem) i notatki z zeszytu w jednym miejscu',
    de: 'Text / Sprache, Belegfotos (mit Zuschnitt) und Notizbuch-Scans an einem Ort',
    fr: 'Texte / voix, photos de reçus (avec recadrage) et notes de carnet au même endroit',
    es: 'Texto / voz, fotos de recibos (con recorte) y notas de cuaderno en un solo lugar',
    ja: 'テキスト・音声・レシート写真（切り抜き対応）・ノート読取をひとつに統合',
    zh: '文本/语音录入、小票拍照（支持裁剪）与手写笔记识别一站完成',
  },
  'layout.createTaskDesc': {
    uk: 'Додати до плану', en: 'Add to schedule', pl: 'Dodaj do planu', de: 'Zum Plan hinzufügen',
    fr: 'Ajouter au planning', es: 'Añadir al plan', ja: '予定に追加', zh: '添加到日程',
  },
  'layout.createHabitDesc': {
    uk: 'Щоденне відстеження', en: 'Daily tracking', pl: 'Codzienne śledzenie', de: 'Tägliches Tracking',
    fr: 'Suivi quotidien', es: 'Seguimiento diario', ja: '毎日のトラッキング', zh: '每日打卡追踪',
  },
  'layout.createTxDesc': {
    uk: 'Дохід або витрату', en: 'Income or expense', pl: 'Przychód lub wydatek', de: 'Einnahme oder Ausgabe',
    fr: 'Revenu ou dépense', es: 'Ingreso o gasto', ja: '収入または支出', zh: '收入或支出记录',
  },
  'layout.createGoalDesc': {
    uk: 'Елементи і завдання', en: 'Steps & linked tasks', pl: 'Kroki i zadania', de: 'Schritte & Aufgaben',
    fr: 'Étapes et tâches', es: 'Pasos y tareas', ja: 'ステップと関連タスク', zh: '拆解步骤与关联任务',
  },
  'layout.fastOpTitle': {
    uk: 'Швидка операція', en: 'Quick transaction', pl: 'Szybka operacja', de: 'Schnellbuchung',
    fr: 'Opération rapide', es: 'Operación rápida', ja: 'クイック取引', zh: '快捷记账',
  },
  'layout.operUah': {
    uk: 'Опер. UAH', en: 'Oper. UAH', pl: 'Oper. UAH', de: 'Oper. UAH',
    fr: 'Opér. UAH', es: 'Oper. UAH', ja: '収支 UAH', zh: '净现金流 UAH',
  },
  'layout.noAccount': {
    uk: 'Без рахунку', en: 'No account', pl: 'Bez konta', de: 'Ohne Konto',
    fr: 'Sans compte', es: 'Sin cuenta', ja: '口座なし', zh: '不指定账户',
  },
  'layout.descShort': {
    uk: 'Опис', en: 'Description', pl: 'Opis', de: 'Beschreibung',
    fr: 'Description', es: 'Descripción', ja: '内容', zh: '描述',
  },
  'layout.tasksTodayCount': {
    uk: 'Задачі сьогодні ({done}/{total})', en: "Today's tasks ({done}/{total})", pl: 'Zadania na dziś ({done}/{total})', de: 'Heutige Aufgaben ({done}/{total})',
    fr: 'Tâches du jour ({done}/{total})', es: 'Tareas de hoy ({done}/{total})', ja: '今日のタスク ({done}/{total})', zh: '今日任务 ({done}/{total})',
  },
  'layout.noTasksToday': {
    uk: 'Немає задач на сьогодні', en: 'No tasks for today', pl: 'Brak zadań na dziś', de: 'Keine Aufgaben für heute',
    fr: 'Aucune tâche pour aujourd’hui', es: 'No hay tareas para hoy', ja: '今日のタスクはありません', zh: '今日暂无任务',
  },
  'layout.feedbackAreaPrefix': {
    uk: 'Розділ: {area}', en: 'Section: {area}', pl: 'Sekcja: {area}', de: 'Bereich: {area}',
    fr: 'Section : {area}', es: 'Sección: {area}', ja: '対象: {area}', zh: '模块：{area}',
  },
  'layout.feedbackSubjectPh': {
    uk: 'Коротка тема...', en: 'Short subject...', pl: 'Krótki temat...', de: 'Kurzer Betreff...',
    fr: 'Sujet court...', es: 'Asunto breve...', ja: '件名...', zh: '简短标题...',
  },
  'layout.feedbackSavedJournal': {
    uk: '✓ Зафіксовано в журналі', en: '✓ Saved to log', pl: '✓ Zapisano w dzienniku', de: '✓ Im Protokoll gespeichert',
    fr: '✓ Enregistré dans le journal', es: '✓ Guardado en el registro', ja: '✓ ログに記録しました', zh: '✓ 已保存到日志',
  },
  'layout.feedbackStoredInProfile': {
    uk: 'Зберігається у вашому профілі', en: 'Stored in your profile', pl: 'Zapisywane w Twoim profilu', de: 'In Ihrem Profil gespeichert',
    fr: 'Enregistré dans votre profil', es: 'Guardado en tu perfil', ja: 'プロフィールに保存されます', zh: '保存在您的个人档案中',
  },
  'layout.feedbackCopyBtn': {
    uk: 'Скопіювати звіт', en: 'Copy report', pl: 'Kopiuj raport', de: 'Bericht kopieren',
    fr: 'Copier le rapport', es: 'Copiar informe', ja: 'レポートをコピー', zh: '复制反馈报告',
  },
  'layout.feedbackCopiedBtn': {
    uk: 'Скопійовано', en: 'Copied', pl: 'Skopiowano', de: 'Kopiert',
    fr: 'Copié', es: 'Copiado', ja: 'コピー済み', zh: '已复制',
  },
  'layout.feedbackEmptyReport': {
    uk: 'Список відгуків NEXOS порожній.', en: 'NEXOS feedback list is empty.', pl: 'Lista opinii NEXOS jest pusta.', de: 'NEXOS-Feedbackliste ist leer.',
    fr: 'La liste des avis NEXOS est vide.', es: 'La lista de comentarios NEXOS está vacía.', ja: 'NEXOSフィードバック一覧は空です。', zh: 'NEXOS 反馈列表为空。',
  },
  'layout.feedbackReturnWork': {
    uk: 'Повернути в роботу', en: 'Reopen', pl: 'Otwórz ponownie', de: 'Wieder öffnen',
    fr: 'Rouvrir', es: 'Reabrir', ja: '未対応に戻す', zh: '重新打开',
  },
  'layout.feedbackMarkResolved': {
    uk: 'Позначити вирішеним', en: 'Mark resolved', pl: 'Oznacz jako rozwiązane', de: 'Als erledigt markieren',
    fr: 'Marquer comme résolu', es: 'Marcar como resuelto', ja: '対応済みにする', zh: '标记为已解决',
  },
  'layout.backToMenu': {
    uk: 'Назад до меню', en: 'Back to menu', pl: 'Wróć do menu', de: 'Zurück zum Menü',
    fr: 'Retour au menu', es: 'Volver al menú', ja: 'メニューに戻る', zh: '返回菜单',
  },
  'layout.startTime': {
    uk: 'Година початку', en: 'Start time', pl: 'Godzina startu', de: 'Startzeit',
    fr: 'Heure de début', es: 'Hora de inicio', ja: '開始時刻', zh: '开始时间',
  },
  'layout.deadlineDate': {
    uk: 'Дедлайн (дата)', en: 'Deadline (date)', pl: 'Termin (data)', de: 'Frist (Datum)',
    fr: 'Échéance (date)', es: 'Fecha límite', ja: '期限（日付）', zh: '截止日期',
  },
  'layout.deadlineTime': {
    uk: 'Дедлайн (час)', en: 'Deadline (time)', pl: 'Termin (czas)', de: 'Frist (Zeit)',
    fr: 'Échéance (heure)', es: 'Hora límite', ja: '期限（時刻）', zh: '截止时间',
  },
  'layout.taskDetailsPh': {
    uk: 'Опис і деталі задачі', en: 'Task description & details', pl: 'Opis i szczegóły zadania', de: 'Aufgabenbeschreibung & Details',
    fr: 'Description et détails de la tâche', es: 'Descripción y detalles', ja: 'タスクの詳細...', zh: '任务描述与详情',
  },
  'layout.otherIncome': {
    uk: 'Інший дохід', en: 'Other income', pl: 'Inny przychód', de: 'Sonstige Einnahmen',
    fr: 'Autre revenu', es: 'Otro ingreso', ja: 'その他収入', zh: '其他收入',
  },
  'layout.noCategory': {
    uk: 'Без категорії', en: 'Uncategorized', pl: 'Bez kategorii', de: 'Ohne Kategorie',
    fr: 'Sans catégorie', es: 'Sin categoría', ja: '未分類', zh: '无分类',
  },
  'layout.accountBindingNone': {
    uk: 'Рахунок: без прив’язки', en: 'Account: unlinked', pl: 'Konto: nieprzypisane', de: 'Konto: nicht verknüpft',
    fr: 'Compte : non lié', es: 'Cuenta: sin vincular', ja: '口座：指定なし', zh: '账户：不关联',
  },
  'layout.totalTerm': {
    uk: 'Загальний термін', en: 'Target timeframe', pl: 'Termin ogólny', de: 'Gesamtzeitraum',
    fr: 'Échéance globale', es: 'Plazo general', ja: '目標期限', zh: '总体期限',
  },
  'layout.goalStepsHeading': {
    uk: 'Елементи / кроки цілі', en: 'Goal steps / milestones', pl: 'Kroki / elementy celu', de: 'Zielschritte / Meilensteine',
    fr: 'Étapes de l’objectif', es: 'Pasos del objetivo', ja: '目標ステップ', zh: '目标步骤',
  },
  'layout.addElement': {
    uk: 'Додати елемент', en: 'Add step', pl: 'Dodaj krok', de: 'Schritt hinzufügen',
    fr: 'Ajouter une étape', es: 'Añadir paso', ja: 'ステップを追加', zh: '添加步骤',
  },
  'layout.elementNum': {
    uk: 'Елемент {num}', en: 'Step {num}', pl: 'Krok {num}', de: 'Schritt {num}',
    fr: 'Étape {num}', es: 'Paso {num}', ja: 'ステップ {num}', zh: '步骤 {num}',
  },
  'layout.commentPh': {
    uk: 'Коментар...', en: 'Comment...', pl: 'Komentarz...', de: 'Kommentar...',
    fr: 'Commentaire...', es: 'Comentario...', ja: 'コメント...', zh: '备注...',
  },
  'layout.goalTasksHeading': {
    uk: 'Завдання для досягнення', en: 'Tasks to achieve goal', pl: 'Zadania do wykonania', de: 'Aufgaben zum Ziel',
    fr: 'Tâches associées', es: 'Tareas para lograrlo', ja: '達成用タスク', zh: '关联行动任务',
  },
  'layout.addGoalTask': {
    uk: 'Додати завдання', en: 'Add task', pl: 'Dodaj zadanie', de: 'Aufgabe hinzufügen',
    fr: 'Ajouter tâche', es: 'Añadir tarea', ja: 'タスクを追加', zh: '添加任务',
  },
  'layout.goalTaskNum': {
    uk: 'Завдання {num} (додасться в Планер)', en: 'Task {num} (added to Planner)', pl: 'Zadanie {num} (trafi do Planera)', de: 'Aufgabe {num} (wird im Planer ergänzt)',
    fr: 'Tâche {num} (ajoutée au Planificateur)', es: 'Tarea {num} (se añade al Planificador)', ja: 'タスク {num}（プランナーに追加）', zh: '任务 {num}（同步至规划器）',
  },
  'layout.areaDesignLang': {
    uk: 'Дизайн і мова', en: 'Design & Language', pl: 'Wygląd i język', de: 'Design & Sprache',
    fr: 'Design & Langue', es: 'Diseño e idioma', ja: 'デザイン・言語', zh: '设计与语言',
  },
  'layout.areaGeneral': {
    uk: 'Загальне', en: 'General', pl: 'Ogólne', de: 'Allgemein',
    fr: 'Général', es: 'General', ja: '全般', zh: '通用',
  },
  'layout.taskForGoalDesc': {
    uk: 'Завдання до цілі «{title}»', en: 'Task for goal "{title}"', pl: 'Zadanie do celu «{title}»', de: 'Aufgabe für Ziel „{title}“',
    fr: 'Tâche pour l’objectif « {title} »', es: 'Tarea para el objetivo «{title}»', ja: '目標「{title}」のタスク', zh: '目标「{title}」的行动任务',
  },
  'app.defaultUserName': {
    uk: 'Друже', en: 'Friend', pl: 'Przyjacielu', de: 'Freund',
    fr: 'Ami', es: 'Amigo', ja: 'ユーザー', zh: '朋友',
  },
  'app.docTitle': {
    uk: 'NEXOS — особистий планер', en: 'NEXOS — Personal Strategic OS', pl: 'NEXOS — osobisty planer', de: 'NEXOS — Persönlicher Planer',
    fr: 'NEXOS — Planificateur personnel', es: 'NEXOS — Planificador personal', ja: 'NEXOS — パーソナル戦略OS', zh: 'NEXOS — 个人战略规划系统',
  },
  'auth.errUnauthorizedDomain': {
    uk: 'Цю адресу сайту не додано до дозволених доменів у Firebase (Authentication → Авторизовані домени).',
    en: 'This domain is not authorized in Firebase (Authentication → Authorized domains).',
    pl: 'Ta domena nie jest dodana do autoryzowanych domen w Firebase (Authentication → Autoryzowane domeny).',
    de: 'Diese Domain ist in Firebase nicht autorisiert (Authentication → Autorisierte Domains).',
    fr: 'Ce domaine n’est pas autorisé dans Firebase (Authentication → Domaines autorisés).',
    es: 'Este dominio no está autorizado en Firebase (Authentication → Dominios autorizados).',
    ja: 'このドメインはFirebaseの承認済みドメインに追加されていません（Authentication → 承認済みドメイン）。',
    zh: '此站点域名尚未添加到 Firebase 授权域名列表中（Authentication → 授权域）。',
  },
  'emoji.label': {
    uk: 'Оберіть емодзі', en: 'Choose an emoji', pl: 'Wybierz emoji', de: 'Emoji auswählen',
    fr: 'Choisir un emoji', es: 'Elige un emoji', ja: '絵文字を選択', zh: '选择表情符号',
  },
  'emoji.pickAria': {
    uk: 'Обрати {emoji}', en: 'Select {emoji}', pl: 'Wybierz {emoji}', de: '{emoji} wählen',
    fr: 'Choisir {emoji}', es: 'Elegir {emoji}', ja: '{emoji}を選択', zh: '选择 {emoji}',
  },
  'emoji.customPh': {
    uk: 'Або вставте свій емодзі', en: 'Or paste your own emoji', pl: 'Lub wklej własne emoji', de: 'Oder eigenes Emoji einfügen',
    fr: 'Ou collez votre propre emoji', es: 'O pega tu propio emoji', ja: 'または独自の絵文字を入力', zh: '或输入自定义表情',
  },
  'aiModal.errImageProcess': {
    uk: 'Не вдалося обробити зображення', en: 'Failed to process image', pl: 'Nie udało się przetworzyć obrazu', de: 'Bild konnte nicht verarbeitet werden',
    fr: 'Impossible de traiter l’image', es: 'No se pudo procesar la imagen', ja: '画像の処理に失敗しました', zh: '图片处理失败',
  },
  'aiModal.errImageRead': {
    uk: 'Не вдалося прочитати файл зображення', en: 'Failed to read image file', pl: 'Nie udało się odczytać pliku obrazu', de: 'Bilddatei konnte nicht gelesen werden',
    fr: 'Impossible de lire le fichier image', es: 'No se pudo leer el archivo de imagen', ja: '画像ファイルを読み込めませんでした', zh: '无法读取图片文件',
  },

  // System activity log & notification translations
  'sysLog.onboardingDoneTitle': {
    uk: 'Налаштування та гайд завершено', en: 'Setup & guide completed', pl: 'Konfiguracja i przewodnik ukończone', de: 'Einrichtung & Guide abgeschlossen',
    fr: 'Configuration et guide terminés', es: 'Configuración y guía completadas', ja: '初期設定とガイドが完了しました', zh: '系统配置与引导已完成',
  },
  'sysLog.onboardingDoneDesc': {
    uk: 'Профіль і стартові параметри збережено', en: 'Profile and initial preferences saved', pl: 'Profil i ustawienia początkowe zapisane', de: 'Profil und Starteinstellungen gespeichert',
    fr: 'Profil et paramètres initiaux enregistrés', es: 'Perfil y ajustes iniciales guardados', ja: 'プロフィールと初期設定を保存しました', zh: '个人档案与初始参数已保存',
  },
  'sysLog.taskDoneTitle': {
    uk: 'Задачу виконано', en: 'Task completed', pl: 'Zadanie ukończone', de: 'Aufgabe erledigt',
    fr: 'Tâche accomplie', es: 'Tarea completada', ja: 'タスクを完了', zh: '已完成任务',
  },
  'sysLog.taskUndoneTitle': {
    uk: 'Виконання скасовано', en: 'Task reopened', pl: 'Cofnięto wykonanie zadania', de: 'Aufgabe wieder geöffnet',
    fr: 'Tâche rouverte', es: 'Tarea reabierta', ja: 'タスクの完了を取消', zh: '已取消完成状态',
  },
  'sysLog.taskAddedTitle': {
    uk: 'Нову задачу додано', en: 'New task added', pl: 'Dodano nowe zadanie', de: 'Neue Aufgabe hinzugefügt',
    fr: 'Nouvelle tâche ajoutée', es: 'Nueva tarea añadida', ja: '新しいタスクを追加', zh: '已添加新任务',
  },
  'sysLog.taskRemovedTitle': {
    uk: 'Задачу видалено', en: 'Task removed', pl: 'Usunięto zadanie', de: 'Aufgabe entfernt',
    fr: 'Tâche supprimée', es: 'Tarea eliminada', ja: 'タスクを削除', zh: '已删除任务',
  },
  'sysLog.habitCheckedTitle': {
    uk: 'Звичку «{name}» виконано', en: 'Habit "{name}" checked', pl: 'Wykonano nawyk «{name}»', de: 'Gewohnheit „{name}“ erledigt',
    fr: 'Habitude « {name} » validée', es: 'Hábito «{name}» completado', ja: '習慣「{name}」を達成', zh: '已打卡习惯「{name}」',
  },
  'sysLog.habitUncheckedTitle': {
    uk: 'Звичку «{name}» скасовано', en: 'Habit "{name}" unchecked', pl: 'Odznaczono nawyk «{name}»', de: 'Gewohnheit „{name}“ zurückgesetzt',
    fr: 'Habitude « {name} » décochée', es: 'Hábito «{name}» desmarcado', ja: '習慣「{name}」を未完了に戻しました', zh: '已取消习惯「{name}」打卡',
  },
  'sysLog.habitStreakDesc': {
    uk: 'Серія: {days} дн.', en: 'Streak: {days} d.', pl: 'Seria: {days} dn.', de: 'Serie: {days} Tg.',
    fr: 'Série : {days} j.', es: 'Racha: {days} d.', ja: '連続記録: {days}日', zh: '连续记录：{days} 天',
  },
  'sysLog.habitAddedTitle': {
    uk: 'Нову звичку «{name}» додано', en: 'New habit "{name}" added', pl: 'Dodano nawyk «{name}»', de: 'Neue Gewohnheit „{name}“ hinzugefügt',
    fr: 'Nouvelle habitude « {name} » ajoutée', es: 'Nuevo hábito «{name}» añadido', ja: '新しい習慣「{name}」を追加', zh: '已添加新习惯「{name}」',
  },
  'sysLog.habitAddedDesc': {
    uk: 'Починай відстежувати щодня', en: 'Start tracking every day', pl: 'Zacznij śledzić codziennie', de: 'Tägliches Tracking gestartet',
    fr: 'Commencez le suivi quotidien', es: 'Empieza el seguimiento diario', ja: '毎日の記録を始めましょう', zh: '开始每日追踪记录',
  },
  'sysLog.habitRemovedTitle': {
    uk: 'Звичку «{name}» видалено', en: 'Habit "{name}" removed', pl: 'Usunięto nawyk «{name}»', de: 'Gewohnheit „{name}“ entfernt',
    fr: 'Habitude « {name} » supprimée', es: 'Hábito «{name}» eliminado', ja: '習慣「{name}」を削除', zh: '已删除习惯「{name}」',
  },
  'sysLog.habitRemovedDesc': {
    uk: 'Серія була {days} дн.', en: 'Previous streak was {days} d.', pl: 'Seria wynosiła {days} dn.', de: 'Vorherige Serie: {days} Tg.',
    fr: 'Série précédente : {days} j.', es: 'La racha era de {days} d.', ja: 'これまでの連続記録: {days}日', zh: '此前连续记录为 {days} 天',
  },
  'sysNotif.budgetExceededTitle': {
    uk: 'Бюджет перевищено', en: 'Budget exceeded', pl: 'Przekroczono budżet', de: 'Budget überschritten',
    fr: 'Budget dépassé', es: 'Presupuesto superado', ja: '予算超過', zh: '预算超支提醒',
  },
  'sysNotif.viewAction': {
    uk: 'Переглянути', en: 'View', pl: 'Zobacz', de: 'Ansehen',
    fr: 'Voir', es: 'Ver', ja: '確認する', zh: '查看详情',
  },
  'sysLog.accountCreatedTitle': {
    uk: 'Створено рахунок «{name}»', en: 'Account "{name}" created', pl: 'Utworzono konto «{name}»', de: 'Konto „{name}“ erstellt',
    fr: 'Compte « {name} » créé', es: 'Cuenta «{name}» creada', ja: '口座「{name}」を作成', zh: '已创建账户「{name}」',
  },
  'sysLog.accountKindCard': {
    uk: 'Картка', en: 'Card', pl: 'Karta', de: 'Karte',
    fr: 'Carte', es: 'Tarjeta', ja: 'カード', zh: '银行卡',
  },
  'sysLog.accountKindCash': {
    uk: 'Готівка', en: 'Cash', pl: 'Gotówka', de: 'Bargeld',
    fr: 'Espèces', es: 'Efectivo', ja: '現金', zh: '现金',
  },
  'sysLog.accountKindSavings': {
    uk: 'Рахунок', en: 'Savings', pl: 'Oszczędności', de: 'Sparkonto',
    fr: 'Épargne', es: 'Ahorro', ja: '貯蓄口座', zh: '储蓄账户',
  },
  'sysLog.transferDefaultTitle': {
    uk: 'Переказ: {from} → {to}', en: 'Transfer: {from} → {to}', pl: 'Przelew: {from} → {to}', de: 'Übertrag: {from} → {to}',
    fr: 'Virement : {from} → {to}', es: 'Transferencia: {from} → {to}', ja: '振替: {from} → {to}', zh: '转账：{from} → {to}',
  },
  'sysLog.transferToNote': {
    uk: 'На рахунок {name}', en: 'To account {name}', pl: 'Na konto {name}', de: 'Auf Konto {name}',
    fr: 'Vers le compte {name}', es: 'A la cuenta {name}', ja: '{name}口座へ', zh: '转入账户 {name}',
  },
  'sysLog.transferFromNote': {
    uk: 'З рахунку {name}', en: 'From account {name}', pl: 'Z konta {name}', de: 'Von Konto {name}',
    fr: 'Depuis le compte {name}', es: 'Desde la cuenta {name}', ja: '{name}口座から', zh: '转出账户 {name}',
  },
  'sysLog.finGoalAddedTitle': {
    uk: 'Нова фінансова ціль додана', en: 'Savings goal added', pl: 'Dodano cel finansowy', de: 'Sparziel hinzugefügt',
    fr: 'Objectif financier ajouté', es: 'Meta financiera añadida', ja: '貯蓄目標を追加', zh: '已添加理财目标',
  },
  'sysLog.finGoalUpdatedTitle': {
    uk: 'Фінансовий показник оновлено', en: 'Savings goal updated', pl: 'Zaktualizowano cel finansowy', de: 'Sparziel aktualisiert',
    fr: 'Objectif financier mis à jour', es: 'Meta financiera actualizada', ja: '貯蓄目標を更新', zh: '已更新理财目标',
  },
  'sysLog.finGoalRemovedTitle': {
    uk: 'Фінансову ціль видалено', en: 'Savings goal removed', pl: 'Usunięto cel finansowy', de: 'Sparziel entfernt',
    fr: 'Objectif financier supprimé', es: 'Meta financiera eliminada', ja: '貯蓄目標を削除', zh: '已删除理财目标',
  },
  'sysLog.freeBalance': {
    uk: 'Вільний баланс', en: 'Available balance', pl: 'Wolne środki', de: 'Freies Guthaben',
    fr: 'Solde disponible', es: 'Saldo disponible', ja: '利用可能残高', zh: '可用余额',
  },
  'sysLog.transferToSavings': {
    uk: 'Переказ у накопичення', en: 'Transfer to savings', pl: 'Wpłata na oszczędności', de: 'Übertrag ins Ersparte',
    fr: 'Versement vers épargne', es: 'Aporte a ahorros', ja: '貯蓄への振替', zh: '转入储蓄',
  },
  'sysLog.returnFromSavings': {
    uk: 'Повернення з накопичень', en: 'Return from savings', pl: 'Wypłata z oszczędności', de: 'Rückbuchung aus Erspartem',
    fr: 'Retrait depuis épargne', es: 'Retiro de ahorros', ja: '貯蓄からの戻入', zh: '从储蓄转出',
  },
  'sysLog.fundsRedirectedTitle': {
    uk: 'Кошти перенаправлено', en: 'Funds redirected', pl: 'Przekierowano środki', de: 'Mittel umgebucht',
    fr: 'Fonds réalloués', es: 'Fondos redirigidos', ja: '資金を振り替えました', zh: '资金已调拨',
  },
  'sysLog.strategicGoalAddedTitle': {
    uk: 'Нову стратегічну ціль додано', en: 'Strategic goal added', pl: 'Dodano cel strategiczny', de: 'Strategisches Ziel hinzugefügt',
    fr: 'Objectif stratégique ajouté', es: 'Objetivo estratégico añadido', ja: '戦略目標を追加', zh: '已添加战略目标',
  },
  'sysLog.categoryCreatedTitle': {
    uk: 'Створено категорію «{name}»', en: 'Category "{name}" created', pl: 'Utworzono kategorię «{name}»', de: 'Kategorie „{name}“ erstellt',
    fr: 'Catégorie « {name} » créée', es: 'Categoría «{name}» creada', ja: 'カテゴリ「{name}」を作成', zh: '已创建分类「{name}」',
  },
  'sysLog.categoryAutoAi': {
    uk: 'автоматично через ШІ', en: 'auto-created by AI', pl: 'automatycznie przez AI', de: 'automatisch durch KI',
    fr: 'créée automatiquement par IA', es: 'creada automáticamente por IA', ja: 'AIにより自動作成', zh: '由 AI 自动创建',
  },
  'sysLog.holidayAddedTitle': {
    uk: 'Додано постійне свято', en: 'Recurring holiday added', pl: 'Dodano święto cykliczne', de: 'Wiederkehrender Feiertag hinzugefügt',
    fr: 'Jour férié récurrent ajouté', es: 'Festivo recurrente añadido', ja: '毎年の記念日を追加', zh: '已添加年度假日',
  },
  'sysLog.eventAddedTitle': {
    uk: 'Подію додано до календаря', en: 'Calendar event added', pl: 'Dodano wydarzenie do kalendarza', de: 'Kalendertermin hinzugefügt',
    fr: 'Événement ajouté au calendrier', es: 'Evento añadido al calendario', ja: '予定をカレンダーに追加', zh: '已添加日程事件',
  },
  'sysLog.noteAddedTitle': {
    uk: 'Додано нотатку: {title}', en: 'Note added: {title}', pl: 'Dodano notatkę: {title}', de: 'Notiz hinzugefügt: {title}',
    fr: 'Note ajoutée : {title}', es: 'Nota añadida: {title}', ja: 'メモを追加: {title}', zh: '已添加笔记：{title}',
  },
  'sysLog.feedbackLogTitle': {
    uk: 'Відгук ({kind}): {title}', en: 'Feedback ({kind}): {title}', pl: 'Opinia ({kind}): {title}', de: 'Feedback ({kind}): {title}',
    fr: 'Avis ({kind}) : {title}', es: 'Comentario ({kind}): {title}', ja: 'フィードバック ({kind}): {title}', zh: '反馈 ({kind})：{title}',
  },

  // Splash screen daily tips, wishes & predictions
  'splash.cat.tip': {
    uk: 'Порада дня', en: 'Tip of the Day', pl: 'Porada dnia', de: 'Tipp des Tages',
    fr: 'Conseil du jour', es: 'Consejo del día', ja: '今日のヒント', zh: '每日建议',
  },
  'splash.cat.wish': {
    uk: 'Побажання', en: 'Daily Wish', pl: 'Życzenie na dziś', de: 'Tageswunsch',
    fr: 'Souhait du jour', es: 'Deseo del día', ja: '今日のメッセージ', zh: '今日祝愿',
  },
  'splash.cat.prediction': {
    uk: 'Передбачення дня', en: 'Daily Outlook', pl: 'Przepowiednia dnia', de: 'Tagesausblick',
    fr: 'Prédiction du jour', es: 'Predicción del día', ja: '今日の運勢', zh: '今日预言',
  },
  'splash.another': {
    uk: 'Інша', en: 'Another', pl: 'Inna', de: 'Nächste',
    fr: 'Autre', es: 'Otra', ja: '次へ', zh: '换一条',
  },

  // Tips (0..4)
  'splash.msg.0': {
    uk: 'Почни день з однієї найважливішої задачі — усе інше складеться набагато легше.',
    en: 'Start your day with one key task — everything else will fall into place much easier.',
    pl: 'Zacznij dzień od jednego najważniejszego zadania — reszta pójdzie znacznie łatwiej.',
    de: 'Beginne den Tag mit der wichtigsten Aufgabe — der Rest wird deutlich leichter.',
    fr: 'Commencez la journée par une tâche essentielle — tout le reste deviendra plus fluide.',
    es: 'Empieza el día con una tarea clave; todo lo demás resultará mucho más sencillo.',
    ja: '1日で最も大切なタスクから始めれば、残りの予定もずっとスムーズに進みます。',
    zh: '每天先完成最重要的一件事，其余安排都会变得轻松许多。',
  },
  'splash.msg.1': {
    uk: '25 хвилин чистого фокусу без сповіщень часто дають більше результату, ніж 2 години метушні.',
    en: '25 minutes of pure focus without distractions often beats 2 hours of multitasking.',
    pl: '25 minut czystego skupienia bez rozpraszaczy często daje więcej niż 2 godziny pośpiechu.',
    de: '25 Minuten voller Fokus ohne Ablenkung bringen oft mehr als 2 Stunden Hektik.',
    fr: '25 minutes de concentration pure valent souvent mieux que 2 heures d’agitation.',
    es: '25 minutos de enfoque puro rinden más que 2 horas haciendo mil cosas a la vez.',
    ja: '通知を切って25分間集中するだけで、2時間の慌ただしい作業以上の成果が出ます。',
    zh: '屏蔽干扰专注 25 分钟，往往胜过忙碌却分散注意力的两小时。',
  },
  'splash.msg.2': {
    uk: 'Записуй навіть дрібні витрати одразу — прозорі фінанси знімають зайвий стрес.',
    en: 'Log even small expenses right away — financial clarity removes hidden stress.',
    pl: 'Zapisuj nawet drobne wydatki od razu — przejrzyste finanse zdejmują zbędny stres.',
    de: 'Erfasse auch kleine Ausgaben sofort — finanzielle Klarheit nimmt spürbar Druck.',
    fr: 'Notez même les petites dépenses aussitôt — la clarté financière apaise l’esprit.',
    es: 'Anota incluso los gastos pequeños al instante: la claridad financiera quita estrés.',
    ja: '小さな出費もその場で記録すると、お金の流れが見えて余計な不安が消えます。',
    zh: '随手记下每一笔小开销，清晰的财务掌控感能消除许多隐形焦虑。',
  },
  'splash.msg.3': {
    uk: 'Маленькі щоденні звички по 10 хвилин за рік створюють масштабний прорив.',
    en: 'Small 10-minute daily habits compound into a massive breakthrough over a year.',
    pl: 'Małe nawyki po 10 minut dziennie w skali roku dają ogromny przełom.',
    de: 'Kleine Gewohnheiten von 10 Minuten am Tag führen über ein Jahr zu großen Sprüngen.',
    fr: 'De petites habitudes de 10 minutes par jour créent de grands résultats sur l’année.',
    es: 'Pequeños hábitos diarios de 10 minutos generan un gran cambio a lo largo del año.',
    ja: '毎日10分の小さな習慣が、1年後には大きな飛躍へとつながります。',
    zh: '每天坚持 10 分钟的小习惯，一年下来会带来惊人的蜕变。',
  },
  'splash.msg.4': {
    uk: 'Не перевантажуй календар: залишай хоча б 20% часу вільним для несподіваних ідей.',
    en: 'Don’t overpack your calendar — keep at least 20% buffer for breathing room and fresh ideas.',
    pl: 'Nie przepełniaj kalendarza — zostaw minimum 20% czasu na oddech i nowe pomysły.',
    de: 'Überlade deinen Kalender nicht — lass mindestens 20 % Puffer für frische Ideen.',
    fr: 'Ne surchargez pas votre agenda — gardez au moins 20 % de marge pour respirer.',
    es: 'No satures tu agenda: deja al menos un 20 % libre para respirar e improvisar.',
    ja: '予定を詰め込みすぎず、少なくとも20%の余白を残すと良いアイデアが浮かびます。',
    zh: '别把日程塞得太满，至少留出 20% 的弹性时间给思考和灵感。',
  },

  // Wishes (5..9)
  'splash.msg.5': {
    uk: 'Нехай сьогодні все вдається легко, спокійно і з відчуттям задоволення від кожного кроку.',
    en: 'May everything flow smoothly today, bringing calm focus and joy in every step.',
    pl: 'Niech dziś wszystko układa się lekko, spokojnie i z satysfakcją z każdego kroku.',
    de: 'Möge heute alles leicht gelingen — mit Ruhe, Klarheit und Freude bei jedem Schritt.',
    fr: 'Que tout s’enchaîne avec douceur aujourd’hui, dans le calme et la satisfaction.',
    es: 'Que hoy todo fluya con calma, claridad y alegría en cada paso que des.',
    ja: '今日という日が穏やかに進み、一歩ごとに充実感を得られますように。',
    zh: '愿你今天一切顺心从容，每一步都能收获踏实的喜悦。',
  },
  'splash.msg.6': {
    uk: 'Бажаю тобі ясності в думках, енергії для сміливих рішень і теплого вечора без поспіху.',
    en: 'Wishing you a clear mind, steady energy for bold moves, and a calm unhurried evening.',
    pl: 'Życzę Ci jasnych myśli, energii do odważnych decyzji i spokojnego wieczoru bez pośpiechu.',
    de: 'Ich wünsche dir einen klaren Kopf, Kraft für mutige Schritte und einen ruhigen Abend.',
    fr: 'Je vous souhaite de la clarté d’esprit, de l’élan et une soirée paisible sans hâte.',
    es: 'Te deseo claridad mental, energía para decidir con valentía y una tarde tranquila.',
    ja: '澄んだ思考と行動するエネルギー、そしてゆったりとした心地よい夜になりますように。',
    zh: '愿你头脑清明、充满行动力，夜晚能安心卸下疲惫、不慌不忙。',
  },
  'splash.msg.7': {
    uk: 'Хай сьогодні знайдеться час і для великих справ, і для маленької радості лише для себе.',
    en: 'May today hold space both for meaningful progress and a small treat just for yourself.',
    pl: 'Niech dziś starczy czasu i na ważne sprawy, i na małą przyjemność tylko dla siebie.',
    de: 'Möge heute Raum sein für große Ziele und für eine kleine Freude nur für dich.',
    fr: 'Qu’aujourd’hui vous laisse du temps pour vos projets et un petit plaisir rien qu’à vous.',
    es: 'Que hoy haya tiempo para avanzar en tus metas y para un pequeño gusto para ti.',
    ja: '大切な目標の前進と、自分へのちょっとしたご褒美の両方が叶う日になりますように。',
    zh: '愿你今天既能稳步推进重要目标，也不忘留给自己一份小小的开心。',
  },
  'splash.msg.8': {
    uk: 'Вір у свій темп: ти рухаєшся саме так швидко, як потрібно для стійкого результату.',
    en: 'Trust your pace — you are moving at the exact speed needed for lasting results.',
    pl: 'Zaufaj swojemu tempu — poruszasz się dokładnie tak szybko, jak trzeba dla trwałych efektów.',
    de: 'Vertraue deinem Tempo — du gehst genau so schnell, wie es für nachhaltigen Erfolg nötig ist.',
    fr: 'Faites confiance à votre rythme : c’est exactement celui qu’il faut pour réussir durablement.',
    es: 'Confía en tu ritmo: avanzas justo a la velocidad necesaria para lograr resultados reales.',
    ja: '自分のペースを信じて。確かな成果のためにちょうど良い速さで進んでいます。',
    zh: '相信自己的节奏，你正以最稳健的速度走向真正持久的成果。',
  },
  'splash.msg.9': {
    uk: 'Нехай сьогодні принесе приємну новину, корисну ідею і вдячність собі за старання.',
    en: 'May today bring good news, a bright idea, and pride in the effort you’ve put in.',
    pl: 'Niech dzisiejszy dzień przyniesie dobrą wiadomość, świetny pomysł i dumę z własnej pracy.',
    de: 'Möge der heutige Tag gute Nachrichten, eine kluge Idee und Stolz auf dein Tun bringen.',
    fr: 'Que cette journée vous apporte une bonne nouvelle, une idée brillante et de la fierté.',
    es: 'Que hoy lleguen buenas noticias, una gran idea y orgullo por todo tu esfuerzo.',
    ja: '今日は素敵な知らせとひらめきが訪れ、自分の頑張りを誇れる一日になりますように。',
    zh: '愿今天为你带来好消息、好灵感，以及对自身努力的由衷认可。',
  },

  // Predictions (10..14)
  'splash.msg.10': {
    uk: 'Сьогодні ідеальний момент, щоб закрити давній «хвіст», який ти давно відкладав — це дасть прилив сил.',
    en: 'Today is a prime moment to finish a lingering task — it will unlock a fresh wave of energy.',
    pl: 'Dziś jest idealny moment, by zamknąć zaległą sprawę — poczujesz od razu przypływ energii.',
    de: 'Heute ist der ideale Moment, eine alte Baustelle abzuschließen — das setzt neue Kraft frei.',
    fr: 'C’est le jour parfait pour boucler un dossier en suspens — vous retrouverez un bel élan.',
    es: 'Hoy es el momento ideal para cerrar ese asunto pendiente; te dará un impulso enorme.',
    ja: '今日はずっと先延ばしにしていた用事を片付ける好機。驚くほど気持ちが軽くなります。',
    zh: '今天非常适合收尾一件拖延已久的小事，完成后你会感到精力瞬间回升。',
  },
  'splash.msg.11': {
    uk: 'На тебе чекає несподівано продуктивна година ближче до середини дня — використай її на головну ціль.',
    en: 'An unexpectedly sharp focus window awaits you today — aim it at your highest-impact goal.',
    pl: 'Czeka Cię dziś wyjątkowo produktywne okno czasu — wykorzystaj je na najważniejszy cel.',
    de: 'Heute wartet ein überraschend produktives Zeitfenster — nutze es für dein Hauptziel.',
    fr: 'Une fenêtre de productivité inattendue s’ouvre aujourd’hui — consacrez-la à votre objectif clé.',
    es: 'Te espera una racha inesperada de gran enfoque hoy; úsala en tu meta principal.',
    ja: '今日は驚くほど集中できる時間帯が訪れます。一番大事な目標に当ててみましょう。',
    zh: '今天会迎来一段意想不到的高效心流时刻，记得把它留给最重要的目标。',
  },
  'splash.msg.12': {
    uk: 'Невелика економія чи мудре фінансове рішення сьогодні приємно здивує тебе наприкінці місяця.',
    en: 'One smart financial choice you make today will pleasantly reward you by month-end.',
    pl: 'Jedna mądra decyzja finansowa z dzisiaj miło Cię zaskoczy pod koniec miesiąca.',
    de: 'Eine kluge Finanzentscheidung von heute wird sich am Monatsende spürbar auszahlen.',
    fr: 'Un choix financier avisé aujourd’hui vous sourira agréablement en fin de mois.',
    es: 'Una decisión financiera inteligente hoy te dará una grata sorpresa a fin de mes.',
    ja: '今日の賢いお金の判断が、月末にうれしい余裕となって返ってくる予感です。',
    zh: '今天做出的一个明智财务决定，将在月底给你带来意想不到的惊喜回报。',
  },
  'splash.msg.13': {
    uk: 'Сьогоднішня розмова або нотатка підкаже нестандартне рішення, яке заощадить купу часу.',
    en: 'A conversation or quick note today will spark a clever shortcut that saves you hours.',
    pl: 'Dzisiejsza rozmowa lub notatka podsunie sprytne rozwiązanie, które oszczędzi mnóstwo czasu.',
    de: 'Ein Gespräch oder eine Notiz liefert heute eine clevere Abkürzung, die viel Zeit spart.',
    fr: 'Un échange ou une note aujourd’hui révélera une astuce qui vous fera gagner un temps précieux.',
    es: 'Una charla o nota de hoy te dará una solución ingeniosa que ahorrará horas.',
    ja: '今日の何気ない会話やメモから、時間を大幅に節約できる名案が生まれそうです。',
    zh: '今天的一段交流或随手记下的想法，可能会为你省下大量时间的妙招。',
  },
  'splash.msg.14': {
    uk: 'Всесвіт на твоєму боці: навіть якщо план зміниться, новий маршрут виявиться ще кращим.',
    en: 'Odds are in your favor: even if plans shift today, the detour will lead somewhere better.',
    pl: 'Szczęście Ci sprzyja: nawet jeśli plan się zmieni, nowa trasa okaże się jeszcze lepsza.',
    de: 'Das Glück ist auf deiner Seite: Selbst wenn sich Pläne ändern, führt der neue Weg weiter.',
    fr: 'La chance vous accompagne : même si le plan change, le nouveau chemin sera meilleur.',
    es: 'Todo juega a tu favor: aunque cambien los planes, el nuevo rumbo será aún mejor.',
    ja: '流れはあなたの味方です。予定が少し変わっても、結果的により良い方向へ進みます。',
    zh: '一切都在向好的方向发展，即使计划临时微调，新路线也会带来更好的结果。',
  },

  // Statement import legacy .xls notice
  'stmt.errLegacyXls': {
    uk: 'Застарілий бінарний формат .xls не підтримується. Збережіть файл як .xlsx або .csv в Excel і спробуйте ще раз.',
    en: 'Legacy binary .xls format is not supported. Please save the file as .xlsx or .csv in Excel and try again.',
    pl: 'Starszy format binarny .xls nie jest obsługiwany. Zapisz plik jako .xlsx lub .csv w Excelu i spróbuj ponownie.',
    de: 'Das alte Binärformat .xls wird nicht unterstützt. Bitte als .xlsx oder .csv speichern und erneut versuchen.',
    fr: 'L’ancien format binaire .xls n’est pas pris en charge. Enregistrez le fichier en .xlsx ou .csv puis réessayez.',
    es: 'El formato binario antiguo .xls no es compatible. Guarda el archivo como .xlsx o .csv e inténtalo de nuevo.',
    ja: '旧形式のバイナリ .xls ファイルは非対応です。Excel等で .xlsx または .csv として保存し直してください。',
    zh: '不支持旧版二进制 .xls 格式，请先在表格软件中另存为 .xlsx 或 .csv 后再导入。',
  },

  // Cloud sync status
  'sync.synced': {
    uk: 'Синхронізовано', en: 'Synced', pl: 'Zsynchronizowano', de: 'Synchronisiert',
    fr: 'Synchronisé', es: 'Sincronizado', ja: '同期済み', zh: '已同步',
  },
  'sync.saving': {
    uk: 'Збереження...', en: 'Saving...', pl: 'Zapisywanie...', de: 'Speichern...',
    fr: 'Enregistrement...', es: 'Guardando...', ja: '保存中...', zh: '保存中...',
  },
  'sync.offline': {
    uk: 'Офлайн-кеш', en: 'Offline cache', pl: 'Tryb offline', de: 'Offline-Cache',
    fr: 'Hors ligne', es: 'Sin conexión', ja: 'オフライン', zh: '离线缓存',
  },
  'sync.error': {
    uk: 'Не збережено', en: 'Not saved', pl: 'Błąd zapisu', de: 'Nicht gespeichert',
    fr: 'Non enregistré', es: 'No guardado', ja: '保存エラー', zh: '未保存',
  },
  'sync.writeError': {
    uk: 'Помилка синхронізації з хмарою. Перевірте інтернет або розмір даних — зміни збережено локально.',
    en: 'Cloud sync write failed. Check your connection or data limits — changes remain safe locally.',
    pl: 'Błąd zapisu w chmurze. Sprawdź połączenie — zmiany są bezpieczne lokalnie.',
    de: 'Cloud-Synchronisierung fehlgeschlagen. Verbindung prüfen — Änderungen bleiben lokal gespeichert.',
    fr: 'Échec de synchronisation cloud. Vérifiez votre connexion — les données restent enregistrées localement.',
    es: 'Error al sincronizar en la nube. Revisa tu conexión: los cambios siguen a salvo en tu dispositivo.',
    ja: 'クラウド同期に失敗しました。通信状況を確認してください（変更はローカルに保持されます）。',
    zh: '云端同步写入失败，请检查网络或数据限制——您的更改已暂存在本地。',
  },

  // Backup & Restore
  'backup.importDone': {
    uk: 'Відновлено дані з резервної копії', en: 'Data restored from backup', pl: 'Przywrócono dane z kopii', de: 'Daten aus Backup wiederhergestellt',
    fr: 'Données restaurées depuis la sauvegarde', es: 'Datos restaurados desde la copia', ja: 'バックアップから復元しました', zh: '已从备份恢复数据',
  },
  'backup.confirmTitle': {
    uk: 'Підтвердити відновлення?', en: 'Confirm backup restore?', pl: 'Potwierdzić przywracanie?', de: 'Wiederherstellung bestätigen?',
    fr: 'Confirmer la restauration ?', es: '¿Confirmar restauración?', ja: '復元の確認', zh: '确认从备份恢复？',
  },
  'backup.confirmRestore': {
    uk: 'Дані з обраного JSON-файлу замінять поточні задачі, звички, рахунки, операції та налаштування. Продовжити?',
    en: 'Data from the selected JSON file will replace your current tasks, habits, accounts, transactions, and settings. Continue?',
    pl: 'Dane z wybranego pliku JSON zastąpią obecne zadania, nawyki, konta, operacje i ustawienia. Kontynuować?',
    de: 'Die Daten aus der gewählten JSON-Datei ersetzen aktuelle Aufgaben, Gewohnheiten, Konten, Buchungen und Einstellungen. Fortfahren?',
    fr: 'Les données du fichier JSON remplaceront vos tâches, habitudes, comptes, opérations et paramètres actuels. Continuer ?',
    es: 'Los datos del archivo JSON reemplazarán tus tareas, hábitos, cuentas, operaciones y ajustes actuales. ¿Continuar?',
    ja: '選択したJSONファイルの内容で現在のタスク・習慣・口座・取引・設定を上書きします。よろしいですか？',
    zh: '所选 JSON 文件的数据将覆盖当前的任务、习惯、账户、交易和设置。是否继续？',
  },

  // Quick Search & Command Bar (Ctrl+K / Cmd+K)
  'cmdk.openBtn': {
    uk: 'Швидкий пошук', en: 'Quick search', pl: 'Szybkie szukanie', de: 'Schnellsuche',
    fr: 'Recherche rapide', es: 'Búsqueda rápida', ja: 'クイック検索', zh: '快捷搜索',
  },
  'cmdk.placeholder': {
    uk: 'Пошук задач, цілей, нотаток або команда ШІ (напр.: «Кава 95 грн»)...',
    en: 'Search tasks, goals, notes or type an AI command (e.g. "Coffee 95 UAH")...',
    pl: 'Szukaj zadań, celów, notatek lub wpisz polecenie AI...',
    de: 'Aufgaben, Ziele, Notizen suchen oder KI-Befehl eingeben...',
    fr: 'Rechercher tâches, objectifs, notes ou saisir une commande IA...',
    es: 'Busca tareas, metas, notas o escribe un comando IA...',
    ja: 'タスク・目標・メモを検索、またはAIコマンドを入力...',
    zh: '搜索任务、目标、笔记，或直接输入 AI 指令（如「咖啡 30 元」）...',
  },
  'cmdk.empty': {
    uk: 'Нічого не знайдено. Спробуйте запустити запит через ШІ нижче.',
    en: 'No matches found. Try running your query with AI below.',
    pl: 'Brak wyników. Wypróbuj polecenie AI poniżej.',
    de: 'Keine Treffer. Starten Sie die Anfrage unten per KI.',
    fr: 'Aucun résultat. Essayez d’exécuter votre demande via l’IA ci-dessous.',
    es: 'Sin resultados. Prueba a ejecutar tu consulta con IA abajo.',
    ja: '一致する項目はありません。下のAIコマンド実行もお試しください。',
    zh: '未找到匹配项，您可以尝试使用下方的 AI 指令执行。',
  },
  'cmdk.nav': {
    uk: 'Навігація', en: 'Navigation', pl: 'Nawigacja', de: 'Navigation',
    fr: 'Navigation', es: 'Navegación', ja: 'ナビゲーション', zh: '页面导航',
  },
  'cmdk.actions': {
    uk: 'Швидкі дії', en: 'Quick actions', pl: 'Szybkie akcje', de: 'Schnellaktionen',
    fr: 'Actions rapides', es: 'Acciones rápidas', ja: 'クイック操作', zh: '快捷操作',
  },
  'cmdk.tasks': {
    uk: 'Задачі', en: 'Tasks', pl: 'Zadania', de: 'Aufgaben',
    fr: 'Tâches', es: 'Tareas', ja: 'タスク', zh: '任务',
  },
  'cmdk.goals': {
    uk: 'Стратегічні цілі', en: 'Strategic goals', pl: 'Cele strategiczne', de: 'Strategische Ziele',
    fr: 'Objectifs stratégiques', es: 'Metas estratégicas', ja: '戦略目標', zh: '战略目标',
  },
  'cmdk.notes': {
    uk: 'Нотатки', en: 'Notes', pl: 'Notatki', de: 'Notizen',
    fr: 'Notes', es: 'Notas', ja: 'メモ', zh: '笔记',
  },
  'cmdk.finance': {
    uk: 'Операції', en: 'Transactions', pl: 'Operacje', de: 'Buchungen',
    fr: 'Opérations', es: 'Operaciones', ja: '取引', zh: '财务记录',
  },
  'cmdk.aiRun': {
    uk: 'Виконати через ШІ: «{query}»', en: 'Run via AI: "{query}"', pl: 'Wykonaj przez AI: «{query}»', de: 'Per KI ausführen: „{query}“',
    fr: 'Exécuter via l’IA : « {query} »', es: 'Ejecutar con IA: «{query}»', ja: 'AIで実行：「{query}」', zh: '通过 AI 执行：「{query}」',
  },
  'cmdk.aiAdded': {
    uk: 'ШІ обробив команду та додав записи', en: 'AI processed the command and updated your data', pl: 'AI przetworzyło polecenie i dodało wpisy', de: 'KI hat den Befehl ausgeführt und Daten ergänzt',
    fr: 'L’IA a traité la commande et mis à jour vos données', es: 'La IA procesó el comando y actualizó tus datos', ja: 'AIがコマンドを処理して記録を追加しました', zh: 'AI 已处理指令并更新了数据',
  },

  // Weekly Review card in Analytics
  'weekly.title': {
    uk: 'Тижневий огляд (Weekly Review)', en: 'Weekly Review', pl: 'Przegląd tygodnia', de: 'Wochenrückblick',
    fr: 'Bilan hebdomadaire', es: 'Resumen semanal', ja: 'ウィークリーレビュー', zh: '每周复盘 (Weekly Review)',
  },
  'weekly.subtitle': {
    uk: 'Зведення за останні 7 днів: Цілі → Задачі → Фокус → Звички → Гроші',
    en: 'Last 7 days snapshot: Goals → Tasks → Focus → Habits → Money',
    pl: 'Podsumowanie 7 dni: Cele → Zadania → Fokus → Nawyki → Finanse',
    de: '7-Tage-Überblick: Ziele → Aufgaben → Fokus → Gewohnheiten → Finanzen',
    fr: 'Synthèse sur 7 jours : Objectifs → Tâches → Focus → Habitudes → Finances',
    es: 'Resumen de 7 días: Metas → Tareas → Enfoque → Hábitos → Dinero',
    ja: '過去7日間の総括：目標 → タスク → 集中 → 習慣 → お金',
    zh: '近 7 天联动复盘：目标 → 任务 → 专注 → 习惯 → 财务',
  },
  'weekly.goalsDone': {
    uk: 'Кроки стратегії', en: 'Goal steps', pl: 'Kroki strategii', de: 'Zielschritte',
    fr: 'Étapes d’objectifs', es: 'Pasos de metas', ja: '目標ステップ', zh: '目标拆解进度',
  },
  'weekly.tasksDone': {
    uk: 'Виконано задач (7 дн.)', en: 'Tasks done (7d)', pl: 'Zadania (7 dn.)', de: 'Aufgaben (7T)',
    fr: 'Tâches (7 j.)', es: 'Tareas (7 d.)', ja: '達成タスク (7日)', zh: '7天完成任务',
  },
  'weekly.netCashflow': {
    uk: 'Чистий потік за 7 дн.', en: '7-day net cashflow', pl: 'Bilans netto (7 dn.)', de: 'Netto-Cashflow (7T)',
    fr: 'Flux net (7 j.)', es: 'Flujo neto (7 d.)', ja: '7日間の純収支', zh: '7天净现金流',
  },
  'weekly.habitsRate': {
    uk: 'Дисципліна звичок', en: 'Habit discipline', pl: 'Dyscyplina nawyków', de: 'Gewohnheitsrate',
    fr: 'Régularité habitudes', es: 'Disciplina hábitos', ja: '習慣達成率', zh: '习惯坚持率',
  },
  'weekly.focusHours': {
    uk: 'Годин фокусу', en: 'Focus time', pl: 'Czas fokusu', de: 'Fokuszeit',
    fr: 'Temps de focus', es: 'Tiempo de enfoque', ja: '集中時間', zh: '专注时长',
  },
  'weekly.openExport': {
    uk: 'Резервна копія та .docx', en: 'Backup & .docx', pl: 'Kopia i .docx', de: 'Backup & .docx',
    fr: 'Sauvegarde & .docx', es: 'Copia y .docx', ja: 'バックアップ / .docx', zh: '备份与 .docx',
  },

  // Browser Push Reminders
  'notif.habitReminderTitle': {
    uk: 'Нагадування про звички', en: 'Habit reminder', pl: 'Przypomnienie o nawykach', de: 'Gewohnheits-Erinnerung',
    fr: 'Rappel d’habitudes', es: 'Recordatorio de hábitos', ja: '習慣リマインダー', zh: '习惯打卡提醒',
  },
  'notif.browserTitle': {
    uk: 'Сповіщення браузера та фону', en: 'Browser & Push Notifications', pl: 'Powiadomienia przeglądarki', de: 'Browser-Benachrichtigungen',
    fr: 'Notifications du navigateur', es: 'Notificaciones del navegador', ja: 'ブラウザ・プッシュ通知', zh: '浏览器推送提醒',
  },
  'notif.browserDesc': {
    uk: 'Отримуйте нагадування за 15 хв до задач і подій календаря, а також вечірній чек-ін звичок.',
    en: 'Receive reminders 15 min before scheduled tasks and calendar events, plus evening habit nudges.',
    pl: 'Otrzymuj powiadomienia 15 min przed zadaniami i wydarzeniami oraz wieczorne przypomnienie o nawykach.',
    de: 'Erhalte Erinnerungen 15 Min. vor Aufgaben/Terminen sowie abendliche Gewohnheits-Hinweise.',
    fr: 'Recevez des rappels 15 min avant vos tâches/événements et un rappel le soir pour vos habitudes.',
    es: 'Recibe avisos 15 min antes de tareas/eventos y recordatorios nocturnos de hábitos.',
    ja: 'タスクや予定の15分前通知、および夜の習慣チェック通知を受け取れます。',
    zh: '在日程和任务开始前 15 分钟以及晚间习惯打卡时间发送系统通知提醒。',
  },
  'notif.browserBtn': {
    uk: 'Увімкнути сповіщення', en: 'Enable notifications', pl: 'Włącz powiadomienia', de: 'Benachrichtigungen aktivieren',
    fr: 'Activer les notifications', es: 'Activar notificaciones', ja: '通知を有効にする', zh: '开启浏览器通知',
  },
  'notif.browserTestBtn': {
    uk: 'Надіслати тест', en: 'Send test alert', pl: 'Wyślij test', de: 'Test senden',
    fr: 'Envoyer un test', es: 'Enviar prueba', ja: 'テスト通知を送信', zh: '发送测试通知',
  },
  'notif.browserTestBody': {
    uk: 'Сповіщення браузера працюють! NEXOS вчасно нагадає про важливі події та звички.',
    en: 'Browser alerts are active! NEXOS will remind you ahead of key events and habits.',
    pl: 'Powiadomienia działają! NEXOS przypomni Ci o ważnych wydarzeniach i nawykach.',
    de: 'Browser-Benachrichtigungen sind aktiv! NEXOS erinnert Sie rechtzeitig an Termine.',
    fr: 'Les notifications fonctionnent ! NEXOS vous préviendra avant vos événements clés.',
    es: '¡Las notificaciones funcionan! NEXOS te avisará a tiempo de tus eventos y hábitos.',
    ja: 'ブラウザ通知が有効です！大切な予定や習慣を時間通りにお知らせします。',
    zh: '浏览器通知已就绪！NEXOS 会准时提醒您的重要日程与习惯。',
  },
  'notif.browserEnabled': {
    uk: 'Увімкнено', en: 'Enabled', pl: 'Włączone', de: 'Aktiviert',
    fr: 'Activé', es: 'Activado', ja: '有効', zh: '已开启',
  },
  'notif.browserDenied': {
    uk: 'Заблоковано в браузері', en: 'Blocked in browser', pl: 'Zablokowane w przeglądarce', de: 'Im Browser blockiert',
    fr: 'Bloqué dans le navigateur', es: 'Bloqueado en navegador', ja: 'ブラウザでブロック中', zh: '浏览器已阻止',
  },
  'notif.browserDefault': {
    uk: 'Ще не активовано', en: 'Not enabled yet', pl: 'Nie włączono', de: 'Noch nicht aktiviert',
    fr: 'Pas encore activé', es: 'Aún no activado', ja: '未設定', zh: '尚未开启',
  },
  'notif.browserUnsupported': {
    uk: 'Не підтримується', en: 'Not supported', pl: 'Nieobsługiwane', de: 'Nicht unterstützt',
    fr: 'Non pris en charge', es: 'No compatible', ja: '非対応', zh: '当前不支持',
  },

  // Workspace Contour / Mode Switcher
  'mode.personal': {
    uk: 'Особистий', en: 'Personal', pl: 'Osobisty', de: 'Privat',
    fr: 'Personnel', es: 'Personal', ja: '個人', zh: '个人',
  },
  'mode.fop': {
    uk: 'ФОП', en: 'FOP', pl: 'FOP', de: 'FOP',
    fr: 'FOP', es: 'FOP', ja: 'FOP', zh: 'FOP',
  },
  'mode.both': {
    uk: 'Обидва', en: 'Both', pl: 'Oba', de: 'Beide',
    fr: 'Les deux', es: 'Ambos', ja: '両方', zh: '双模式',
  },
  'mode.switcherAria': {
    uk: 'Перемикач режиму простору: Особистий або ФОП',
    en: 'Workspace mode switcher: Personal or FOP',
    pl: 'Przełącznik trybu przestrzeni: Osobisty lub FOP',
    de: 'Bereichswechsel: Privat oder FOP',
    fr: 'Sélecteur d’espace : Personnel ou FOP',
    es: 'Selector de espacio: Personal o FOP',
    ja: 'ワークスペース切替：個人 または FOP',
    zh: '工作区模式切换：个人或 FOP',
  },
  'mode.settingsTitle': {
    uk: 'Робочий простір (Особистий / ФОП)',
    en: 'Workspace Mode (Personal / FOP)',
    pl: 'Tryb przestrzeni (Osobisty / FOP)',
    de: 'Arbeitsbereich (Privat / FOP)',
    fr: 'Espace de travail (Personnel / FOP)',
    es: 'Espacio de trabajo (Personal / FOP)',
    ja: 'ワークスペースモード（個人 / FOP）',
    zh: '工作区模式（个人 / FOP）',
  },
  'mode.settingsDesc': {
    uk: 'Фінанси, рахунки, бюджет, задачі та аналітика ведуться окремо для особистого життя і бізнесу ФОП',
    en: 'Accounts, budgets, transactions, goals, and analytics are separated between Personal and FOP business contours',
    pl: 'Konta, budżety, transakcje, cele i analityka są rozdzielone między tryb Osobisty i FOP',
    de: 'Konten, Budgets, Buchungen, Ziele und Analysen werden getrennt für Privat und FOP geführt',
    fr: 'Comptes, budgets, opérations, objectifs et analyses sont séparés entre Personnel et FOP',
    es: 'Cuentas, presupuestos, operaciones, metas y analítica se separan entre Personal y FOP',
    ja: '口座・予算・取引・目標・分析を個人とFOP事業で分離して管理します',
    zh: '个人与 FOP 业务轮廓下的账户、预算、流水、目标与分析相互隔离',
  },
};
