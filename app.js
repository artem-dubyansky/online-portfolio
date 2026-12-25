
"use strict";

const STORAGE_KEY = "navigator_future_v2";

const defaultData = {
  profile: { name: "", grade: "" },
  projects: [],
  achievements: [],
  courses: [],
  route: [],
  testResult: null
};

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || typeof saved !== "object") return structuredClone(defaultData);

    return {
      ...structuredClone(defaultData),
      ...saved,
      profile: { ...defaultData.profile, ...(saved.profile || {}) },
      projects: Array.isArray(saved.projects) ? saved.projects : [],
      achievements: Array.isArray(saved.achievements) ? saved.achievements : [],
      courses: Array.isArray(saved.courses) ? saved.courses : [],
      route: Array.isArray(saved.route) ? saved.route : []
    };
  } catch {
    return structuredClone(defaultData);
  }
}

let data = loadData();
let quizAnswers = {};
let currentPage = "home";

function createId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
}

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}


function showNotice(message, type = "success") {
  const root = document.body;
  if (!root) return;
  let notice = document.getElementById("app-notice");
  if (!notice) {
    notice = document.createElement("div");
    notice.id = "app-notice";
    notice.className = "app-notice";
    root.append(notice);
  }
  window.clearTimeout(notice.dismissTimer);
  notice.setAttribute("role", type === "error" ? "alert" : "status");
  notice.setAttribute("aria-live", type === "error" ? "assertive" : "polite");
  notice.className = "app-notice" + (type === "error" ? " is-error" : type === "warning" ? " is-warning" : "");
  notice.textContent = String(message || "");
  requestAnimationFrame(() => notice.classList.add("is-visible"));
  notice.dismissTimer = window.setTimeout(() => {
    notice.classList.remove("is-visible");
    window.setTimeout(() => notice.remove(), 220);
  }, 3600);
}

function confirmInPage(message) {
  return new Promise(resolve => {
    const root = document.getElementById("app");
    if (!root) return resolve(false);
    root.querySelector("#app-inline-confirm")?.remove();
    const panel = document.createElement("div");
    panel.id = "app-inline-confirm";
    panel.className = "app-inline-confirm";
    panel.setAttribute("role", "alertdialog");
    panel.setAttribute("aria-modal", "true");
    const text = document.createElement("p");
    text.textContent = message;
    const actions = document.createElement("div");
    actions.className = "app-inline-confirm-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "secondary-button";
    cancel.textContent = "Отмена";
    const approve = document.createElement("button");
    approve.type = "button";
    approve.className = "danger-button";
    approve.textContent = "Удалить данные";
    const finish = value => { panel.remove(); resolve(value); };
    cancel.addEventListener("click", () => finish(false));
    approve.addEventListener("click", () => finish(true));
    actions.append(cancel, approve);
    panel.append(text, actions);
    root.prepend(panel);
    cancel.focus();
  });
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error("Не удалось сохранить данные:", error);
    showNotice("Браузер не смог сохранить изменения. Проверь свободное место и настройки хранения сайта.");
    return false;
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#039;"
  })[char]);
}

const app = document.getElementById("app");
const pages = {
  orientation: { title: "Профориентация", description: "Ответь на 15 вопросов о своих интересах и предпочтениях. Результат поможет выбрать направления, которые стоит изучить подробнее. Это ориентир, а не профессиональный диагноз." },
  professions: { title: "Профессиональное направление", description: "Изучай, чем занимаются специалисты, какие задачи решают и какие знания используют в работе." },
  practice: { title: "Практика и проекты", description: "Попробуй задачи из разных областей, создай собственные проекты и сохрани результаты в портфолио." },
  education: { title: "Образование", description: "Сохраняй курсы, кружки и учебные программы. Перед добавлением проверяй условия и даты на странице организатора." },
  route: { title: "Мой маршрут", description: "Составь список учебных целей и следующих шагов. Отмечай выполненное и возвращайся к плану, когда он меняется." },
  portfolio: { title: "Портфолио", description: "Собирай проекты, олимпиады, сертификаты и другие достижения. При необходимости оформи материалы в документ." },
  opportunities: { title: "Возможности", description: "Добавляй олимпиады, конкурсы и мероприятия. Сверяй сроки, требования и правила с официальной информацией." },
  admission: { title: "Поступление", description: "Сравнивай учебные заведения и программы. Записывай требования, экзамены и сроки приёма со ссылками на официальные источники." }
};

const professions = [
  { name: "Инженер-конструктор", field: "Инженерия", description: "Разрабатывает конструкции, механизмы и технические решения.", skills: "Физика, математика, черчение, 3D-моделирование" },
  { name: "Программист", field: "IT", description: "Создаёт программы, сайты и цифровые сервисы.", skills: "Алгоритмы, логика, языки программирования" },
  { name: "Архитектор", field: "Проектирование", description: "Проектирует здания и пространства.", skills: "Черчение, пространственное мышление, дизайн" },
  { name: "Биотехнолог", field: "Наука", description: "Применяет биологические процессы для решения практических задач.", skills: "Биология, химия, исследовательские навыки" },
  { name: "Врач", field: "Медицина", description: "Занимается диагностикой, профилактикой и лечением заболеваний.", skills: "Биология, химия, коммуникация" },
  { name: "Экономист", field: "Экономика", description: "Анализирует финансовые и экономические процессы.", skills: "Математика, анализ данных, экономика" },
  { name: "Дизайнер интерфейсов", field: "Дизайн и IT", description: "Проектирует удобные цифровые продукты.", skills: "Дизайн, исследование пользователей, логика" },
  { name: "Эколог", field: "Наука", description: "Изучает окружающую среду и способы её сохранения.", skills: "Биология, география, анализ данных" },
  { name: "Предприниматель", field: "Бизнес", description: "Создаёт и развивает продукты и организации.", skills: "Планирование, коммуникация, экономика" },
  { name: "Робототехник", field: "Инженерия и IT", description: "Разрабатывает робототехнические системы.", skills: "Программирование, физика, электроника" },
  { name: "Инженер-строитель", field: "Строительство", description: "Проектирует и контролирует строительство зданий и сооружений.", skills: "Математика, физика, черчение, расчёты" },
  { name: "Инженер-электроник", field: "Электроника", description: "Разрабатывает электронные устройства и схемы.", skills: "Физика, схемотехника, программирование" },
  { name: "Инженер-энергетик", field: "Энергетика", description: "Проектирует системы производства и распределения энергии.", skills: "Физика, математика, электротехника" },
  { name: "Авиаконструктор", field: "Авиация", description: "Разрабатывает конструкции самолётов и летательных аппаратов.", skills: "Физика, математика, 3D-моделирование" },
  { name: "Инженер-робототехник", field: "Робототехника", description: "Создаёт роботов и системы автоматического управления.", skills: "Математика, физика, электроника, код" },
  { name: "Специалист по мехатронике", field: "Инженерия", description: "Объединяет механику, электронику и программное управление.", skills: "Физика, математика, автоматика" },
  { name: "Разработчик игр", field: "IT", description: "Создаёт игровые механики, системы и интерактивные миры.", skills: "Программирование, математика, командная работа" },
  { name: "Веб-разработчик", field: "IT", description: "Создаёт сайты и веб-приложения.", skills: "HTML, CSS, JavaScript, логика" },
  { name: "Разработчик мобильных приложений", field: "IT", description: "Создаёт приложения для смартфонов и планшетов.", skills: "Программирование, UX, тестирование" },
  { name: "Специалист по кибербезопасности", field: "IT", description: "Помогает защищать информационные системы и данные.", skills: "Сети, операционные системы, программирование" },
  { name: "Аналитик данных", field: "IT и аналитика", description: "Изучает данные и находит закономерности для принятия решений.", skills: "Математика, статистика, SQL, визуализация" },
  { name: "Специалист по искусственному интеллекту", field: "IT и наука", description: "Разрабатывает и исследует системы машинного обучения.", skills: "Математика, Python, статистика" },
  { name: "Системный аналитик", field: "IT", description: "Описывает требования и проектирует взаимодействие частей системы.", skills: "Логика, моделирование процессов, коммуникация" },
  { name: "Тестировщик программного обеспечения", field: "IT", description: "Проверяет программы и помогает находить ошибки.", skills: "Внимательность, логика, основы программирования" },
  { name: "Администратор баз данных", field: "IT", description: "Организует хранение, доступность и защиту данных.", skills: "SQL, базы данных, системное мышление" },
  { name: "Геолог", field: "Наука", description: "Изучает строение Земли, горные породы и природные ресурсы.", skills: "География, химия, физика, наблюдательность" },
  { name: "Астроном", field: "Наука", description: "Исследует небесные объекты и процессы во Вселенной.", skills: "Физика, математика, анализ данных" },
  { name: "Физик-исследователь", field: "Наука", description: "Изучает физические явления и проверяет научные гипотезы.", skills: "Математика, физика, эксперимент" },
  { name: "Химик-технолог", field: "Наука и производство", description: "Разрабатывает и улучшает химические производственные процессы.", skills: "Химия, математика, лабораторные методы" },
  { name: "Микробиолог", field: "Наука и медицина", description: "Изучает микроорганизмы и их свойства.", skills: "Биология, химия, аккуратность" },
  { name: "Генетик", field: "Наука и медицина", description: "Исследует наследственность и работу генов.", skills: "Биология, химия, статистика" },
  { name: "Нейробиолог", field: "Наука и медицина", description: "Изучает нервную систему и работу мозга.", skills: "Биология, химия, математика" },
  { name: "Ветеринарный врач", field: "Медицина", description: "Занимается здоровьем и лечением животных.", skills: "Биология, химия, наблюдательность" },
  { name: "Фармацевт", field: "Медицина", description: "Работает с лекарственными средствами и правилами их применения.", skills: "Химия, биология, точность" },
  { name: "Стоматолог", field: "Медицина", description: "Диагностирует и лечит заболевания зубов и полости рта.", skills: "Биология, химия, точность, коммуникация" },
  { name: "Психолог", field: "Социальные науки", description: "Изучает поведение и помогает людям решать психологические задачи.", skills: "Психология, коммуникация, анализ" },
  { name: "Учитель", field: "Образование", description: "Объясняет учебный материал и помогает ученикам развивать знания.", skills: "Знание предмета, коммуникация, организация" },
  { name: "Преподаватель университета", field: "Образование и наука", description: "Преподаёт дисциплины и участвует в научной работе.", skills: "Профильная наука, исследования, публичные выступления" },
  { name: "Юрист", field: "Право", description: "Работает с законами, документами и правовыми вопросами.", skills: "Обществознание, логика, работа с текстами" },
  { name: "Журналист", field: "Медиа", description: "Находит информацию, проверяет факты и готовит материалы для аудитории.", skills: "Русский язык, исследование, коммуникация" },
  { name: "Переводчик", field: "Языки", description: "Передаёт смысл устной и письменной речи на другом языке.", skills: "Иностранные языки, грамотность, культурный кругозор" },
  { name: "Архитектор городской среды", field: "Архитектура", description: "Проектирует общественные пространства и городскую инфраструктуру.", skills: "Геометрия, дизайн, черчение, экология" },
  { name: "Графический дизайнер", field: "Дизайн", description: "Создаёт визуальные материалы для брендов и коммуникаций.", skills: "Композиция, типографика, графические редакторы" },
  { name: "Промышленный дизайнер", field: "Дизайн и инженерия", description: "Проектирует внешний вид и удобство физических продуктов.", skills: "Рисунок, 3D-моделирование, эргономика" },
  { name: "Аниматор", field: "Медиа и дизайн", description: "Создаёт движение и визуальные истории для видео и игр.", skills: "Рисунок, композиция, основы анимации" },
  { name: "Фотограф", field: "Медиа", description: "Создаёт фотографии для художественных, информационных и коммерческих задач.", skills: "Композиция, свет, визуальное мышление" },
  { name: "Продюсер", field: "Медиа и бизнес", description: "Организует создание и выпуск творческих или медиапроектов.", skills: "Планирование, бюджетирование, коммуникация" },
  { name: "Маркетолог", field: "Бизнес", description: "Изучает аудиторию и помогает продвигать продукты и услуги.", skills: "Аналитика, коммуникация, экономика" },
  { name: "Финансовый аналитик", field: "Финансы", description: "Анализирует финансовые показатели и оценивает экономические решения.", skills: "Математика, статистика, экономика" },
  { name: "Менеджер проектов", field: "Управление", description: "Планирует работу команды, сроки, задачи и ресурсы проекта.", skills: "Организация, коммуникация, аналитика" },
  { name: "Логист", field: "Бизнес и транспорт", description: "Планирует перемещение товаров и управление поставками.", skills: "Математика, аналитика, планирование" },
  { name: "Специалист по персоналу", field: "Управление", description: "Помогает организациям находить и развивать сотрудников.", skills: "Коммуникация, психология, организация" },
  { name: "Предприниматель в технологиях", field: "Бизнес и технологии", description: "Создаёт компании и продукты на основе новых технологий.", skills: "Планирование, экономика, командная работа" },
  { name: "Агроном", field: "Сельское хозяйство", description: "Разрабатывает подходы к выращиванию сельскохозяйственных культур.", skills: "Биология, химия, экология" },
  { name: "Специалист по климату", field: "Наука и экология", description: "Исследует климатические процессы и изменения окружающей среды.", skills: "География, физика, математика, анализ данных" },
  { name: "Гидролог", field: "Наука и экология", description: "Изучает водные ресурсы и движение воды в природе.", skills: "География, физика, математика" },
  { name: "Специалист по беспилотным системам", field: "Инженерия и IT", description: "Проектирует и исследует гражданские беспилотные системы.", skills: "Программирование, электроника, физика" },
  { name: "Инженер по автоматизации", field: "Промышленность", description: "Создаёт системы автоматического управления оборудованием.", skills: "Физика, программирование, электроника" },
  { name: "Специалист по качеству", field: "Промышленность", description: "Проверяет соответствие продукции установленным требованиям.", skills: "Аналитика, точность, технические стандарты" },
  { name: "Специалист по устойчивому развитию", field: "Экология и бизнес", description: "Помогает организациям учитывать экологические и социальные последствия решений.", skills: "Экология, аналитика, экономика" }
];

const quiz = [
  {
    "section": "Интересы",
    "question": "Какая задача кажется тебе наиболее увлекательной?",
    "options": [
      [
        "Спроектировать механизм или устройство",
        "engineering",
        "technical"
      ],
      [
        "Создать сайт или приложение",
        "it",
        "logic"
      ],
      [
        "Поставить опыт и проверить гипотезу",
        "science",
        "research"
      ],
      [
        "Придумать и организовать полезный проект",
        "business",
        "organization"
      ],
      [
        "Разработать внешний вид продукта",
        "design",
        "creativity"
      ]
    ]
  },
  {
    "section": "Интересы",
    "question": "Какой результат работы тебе хотелось бы увидеть?",
    "options": [
      [
        "Работающую техническую конструкцию",
        "engineering",
        "technical"
      ],
      [
        "Программу, которой пользуются люди",
        "it",
        "logic"
      ],
      [
        "Объяснение научного явления",
        "science",
        "research"
      ],
      [
        "Успешно реализованную идею или мероприятие",
        "business",
        "communication"
      ],
      [
        "Удобный и красивый интерфейс",
        "design",
        "creativity"
      ]
    ]
  },
  {
    "section": "Интересы",
    "question": "Какую тему ты скорее выберешь для самостоятельного изучения?",
    "options": [
      [
        "Как устроены машины и приборы",
        "engineering",
        "technical"
      ],
      [
        "Как работают алгоритмы и цифровые сервисы",
        "it",
        "logic"
      ],
      [
        "Как устроены живые организмы и природа",
        "science",
        "research"
      ],
      [
        "Как создаются компании и продукты",
        "business",
        "organization"
      ],
      [
        "Как цвет, форма и композиция влияют на восприятие",
        "design",
        "creativity"
      ]
    ]
  },
  {
    "section": "Интересы",
    "question": "Какой проект ты бы хотел попробовать сделать?",
    "options": [
      [
        "Модель устройства или робота",
        "engineering",
        "technical"
      ],
      [
        "Небольшое приложение или игру",
        "it",
        "logic"
      ],
      [
        "Исследование с выводами",
        "science",
        "research"
      ],
      [
        "План запуска школьной инициативы",
        "business",
        "communication"
      ],
      [
        "Макет сайта, предмета или пространства",
        "design",
        "creativity"
      ]
    ]
  },
  {
    "section": "Интересы",
    "question": "С какими материалами или инструментами тебе интереснее работать?",
    "options": [
      [
        "Чертежи, детали и технические модели",
        "engineering",
        "technical"
      ],
      [
        "Код, данные и цифровые инструменты",
        "it",
        "logic"
      ],
      [
        "Наблюдения, измерения и научные материалы",
        "science",
        "research"
      ],
      [
        "Планы, бюджеты и командные задачи",
        "business",
        "organization"
      ],
      [
        "Эскизы, изображения и макеты",
        "design",
        "creativity"
      ]
    ]
  },
  {
    "section": "Мышление и навыки",
    "question": "Если задача кажется сложной, с чего ты обычно начинаешь?",
    "options": [
      [
        "Разбиваю её на логические шаги",
        "it",
        "logic"
      ],
      [
        "Рисую схему или придумываю несколько вариантов",
        "design",
        "creativity"
      ],
      [
        "Проверяю, как устроены детали и система",
        "engineering",
        "technical"
      ],
      [
        "Ищу дополнительные сведения и доказательства",
        "science",
        "research"
      ],
      [
        "Обсуждаю задачу с другими",
        "business",
        "communication"
      ]
    ]
  },
  {
    "section": "Мышление и навыки",
    "question": "Какое задание тебе было бы интереснее выполнить?",
    "options": [
      [
        "Найти закономерность в таблице данных",
        "it",
        "logic"
      ],
      [
        "Придумать необычное оформление",
        "design",
        "creativity"
      ],
      [
        "Собрать модель по инструкции",
        "engineering",
        "technical"
      ],
      [
        "Сравнить результаты наблюдений",
        "science",
        "research"
      ],
      [
        "Распределить роли в небольшой команде",
        "business",
        "organization"
      ]
    ]
  },
  {
    "section": "Мышление и навыки",
    "question": "Что у тебя вызывает больше интереса?",
    "options": [
      [
        "Головоломки и задачи с правилами",
        "it",
        "logic"
      ],
      [
        "Открытые задачи, где можно придумать своё решение",
        "design",
        "creativity"
      ],
      [
        "Понимание принципа работы устройств",
        "engineering",
        "technical"
      ],
      [
        "Поиск причин и проверка предположений",
        "science",
        "research"
      ],
      [
        "Объяснение идей и обмен мнениями",
        "business",
        "communication"
      ]
    ]
  },
  {
    "section": "Мышление и навыки",
    "question": "Какой способ работы тебе ближе?",
    "options": [
      [
        "Анализировать информацию и делать выводы",
        "it",
        "logic"
      ],
      [
        "Создавать эскизы и визуальные концепции",
        "design",
        "creativity"
      ],
      [
        "Работать с инструментами и техническими моделями",
        "engineering",
        "technical"
      ],
      [
        "Проводить наблюдения и фиксировать результаты",
        "science",
        "research"
      ],
      [
        "Координировать задачи и помогать команде",
        "business",
        "organization"
      ]
    ]
  },
  {
    "section": "Мышление и навыки",
    "question": "Какой результат ты считаешь самым убедительным?",
    "options": [
      [
        "Решение, которое можно логически доказать",
        "it",
        "logic"
      ],
      [
        "Оригинальная идея с понятным визуальным образом",
        "design",
        "creativity"
      ],
      [
        "Модель, которая работает на практике",
        "engineering",
        "technical"
      ],
      [
        "Вывод, подтверждённый наблюдениями",
        "science",
        "research"
      ],
      [
        "Результат, которого команда достигла вместе",
        "business",
        "communication"
      ]
    ]
  },
  {
    "section": "Предпочтения в работе",
    "question": "В какой обстановке тебе было бы комфортнее работать?",
    "options": [
      [
        "Спокойно решать задачи самостоятельно",
        "it",
        "logic"
      ],
      [
        "Свободно придумывать и экспериментировать",
        "design",
        "creativity"
      ],
      [
        "Работать с оборудованием и моделями",
        "engineering",
        "technical"
      ],
      [
        "Изучать информацию и проводить исследования",
        "science",
        "research"
      ],
      [
        "Общаться и взаимодействовать с людьми",
        "business",
        "communication"
      ]
    ]
  },
  {
    "section": "Предпочтения в работе",
    "question": "Что для тебя важнее в командном проекте?",
    "options": [
      [
        "Понятные задачи и последовательность действий",
        "it",
        "logic"
      ],
      [
        "Возможность предложить нестандартную идею",
        "design",
        "creativity"
      ],
      [
        "Создать и проверить работающий прототип",
        "engineering",
        "technical"
      ],
      [
        "Точность и обоснованность результата",
        "science",
        "research"
      ],
      [
        "Обсуждать решения и объединять участников",
        "business",
        "communication"
      ]
    ]
  },
  {
    "section": "Предпочтения в работе",
    "question": "Какую роль ты бы выбрал в небольшой команде?",
    "options": [
      [
        "Продумать логику и последовательность",
        "it",
        "logic"
      ],
      [
        "Отвечать за идеи и визуальную часть",
        "design",
        "creativity"
      ],
      [
        "Собирать и проверять техническую часть",
        "engineering",
        "technical"
      ],
      [
        "Искать информацию и проверять факты",
        "science",
        "research"
      ],
      [
        "Распределять задачи и следить за сроками",
        "business",
        "organization"
      ]
    ]
  },
  {
    "section": "Предпочтения в работе",
    "question": "Какой рабочий процесс тебе ближе?",
    "options": [
      [
        "Постепенно улучшать алгоритм или систему",
        "it",
        "logic"
      ],
      [
        "Пробовать разные идеи и менять концепцию",
        "design",
        "creativity"
      ],
      [
        "Создавать, тестировать и дорабатывать устройство",
        "engineering",
        "technical"
      ],
      [
        "Ставить вопросы и искать подтверждения",
        "science",
        "research"
      ],
      [
        "Планировать этапы и взаимодействие людей",
        "business",
        "organization"
      ]
    ]
  },
  {
    "section": "Предпочтения в работе",
    "question": "Что помогло бы тебе почувствовать, что проект удался?",
    "options": [
      [
        "Всё работает чётко и без лишних шагов",
        "it",
        "logic"
      ],
      [
        "Получилось выразительное и оригинальное решение",
        "design",
        "creativity"
      ],
      [
        "Идея превратилась в работающую конструкцию",
        "engineering",
        "technical"
      ],
      [
        "Удалось узнать что-то новое и подтвердить выводы",
        "science",
        "research"
      ],
      [
        "Команда достигла общей цели",
        "business",
        "communication"
      ]
    ]
  }
];

const fieldNames = {
  engineering: "Инженерия и технологии",
  it: "Информационные технологии",
  science: "Наука и исследования",
  business: "Бизнес и управление",
  design: "Дизайн и творчество"
};

const skillNames = {
  logic: "Логическое мышление",
  creativity: "Творческое мышление",
  technical: "Техническое мышление",
  communication: "Коммуникация",
  research: "Исследовательский подход",
  organization: "Организация и планирование"
};

const fieldDescriptions = {
  engineering: "конструирование, инженерия, робототехника и технические системы",
  it: "программирование, анализ данных и цифровые продукты",
  science: "естественные науки, исследования и эксперименты",
  business: "управление, предпринимательство и организация проектов",
  design: "дизайн, визуальные коммуникации и создание пользовательского опыта"
};

function pageHeader(id) {
  return `<div class="page-header">
    <span class="eyebrow">РАЗДЕЛ ПЛАТФОРМЫ</span>
    <h1 class="page-title">${pages[id].title}</h1>
    <p class="page-intro">${pages[id].description}</p>
  </div>`;
}

function renderHome() {
  const hasDiagnostic = Boolean(data.testResult);
  const routeItems = Array.isArray(data.route) ? data.route : [];
  const completed = routeItems.filter(item => item.done).length;
  const achievements = Array.isArray(data.achievements) ? data.achievements.length : 0;
  const projects = Array.isArray(data.projects) ? data.projects.length : 0;

  app.innerHTML = `
    <section class="home-hero" aria-labelledby="home-title">
      <div class="home-hero-copy">
        <p class="home-kicker">Для учеников 7–11 классов</p>
        <h1 id="home-title">Пока не решил, кем стать? <em>Начни с того, что тебе интересно.</em></h1>
        <p class="home-lead">Пройди диагностику интересов, посмотри, чем занимаются специалисты, попробуй практические задания и сохрани результаты в портфолио.</p>
        <div class="home-actions">
          <button class="primary-button" data-page="orientation">${hasDiagnostic ? "Открыть результат диагностики" : "Пройти диагностику"}</button>
          <button class="text-button" data-page="professions">Посмотреть профессии <span aria-hidden="true">→</span></button>
        </div>
        <p class="home-note">15 вопросов · около 5 минут · без оценки и правильных ответов</p>
      </div>
      <aside class="home-record" aria-label="Твои записи на платформе">
        <div class="home-record-head"><span>ТВОИ ЗАПИСИ</span><span class="home-record-state">${hasDiagnostic ? "Диагностика пройдена" : "Можно начать"}</span></div>
        <h2>Что уже сохранено</h2>
        <div class="home-record-grid">
          <div><strong>${projects}</strong><span>проектов</span></div>
          <div><strong>${achievements}</strong><span>достижений</span></div>
        </div>
        <div class="home-route-progress">
          <div class="home-route-label"><span>Шаги маршрута</span><strong>${completed} из ${routeItems.length}</strong></div>
          <div class="home-route-track" role="progressbar" aria-label="Выполненные шаги маршрута" aria-valuemin="0" aria-valuemax="${Math.max(routeItems.length, 1)}" aria-valuenow="${completed}"><span style="width:${routeItems.length ? Math.round(completed / routeItems.length * 100) : 0}%"></span></div>
        </div>
        <button class="home-record-link" data-page="portfolio">Открыть портфолио <span aria-hidden="true">↗</span></button>
        <p>Записи хранятся в этом браузере на твоём устройстве.</p>
      </aside>
    </section>

    <section class="home-platform-map" aria-labelledby="platform-map-title">
      <div class="home-section-heading home-platform-heading">
        <p class="home-kicker">СТРУКТУРА ПЛАТФОРМЫ</p>
        <h2 id="platform-map-title">От интереса — к осознанному выбору</h2>
        <p>Восемь связанных разделов помогают последовательно исследовать профессии, получать опыт, планировать обучение и готовиться к поступлению.</p>
      </div>
      <div class="platform-map-visual" role="img" aria-label="Схема из восьми разделов: профориентация, мир профессий, практика и проекты, образование, мой маршрут, портфолио, возможности и поступление.">
        <svg viewBox="0 0 1120 258" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M140 70 H980 M980 70 V190 H140" fill="none" stroke="#9AAEC4" stroke-width="2"/>
          <path d="M140 70 H980 M980 190 H140" fill="none" stroke="#9AAEC4" stroke-width="2" stroke-dasharray="4 7"/>
          <g fill="#F4F3EF" stroke="#315F91" stroke-width="2">
            <circle cx="140" cy="70" r="20"/><circle cx="420" cy="70" r="20"/><circle cx="700" cy="70" r="20"/><circle cx="980" cy="70" r="20"/>
            <circle cx="980" cy="190" r="20"/><circle cx="700" cy="190" r="20"/><circle cx="420" cy="190" r="20"/><circle cx="140" cy="190" r="20"/>
          </g>
          <g fill="#24466F" font-family="IBM Plex Sans, Arial, sans-serif" font-size="15" font-weight="700" text-anchor="middle" dominant-baseline="central">
            <text x="140" y="70">01</text><text x="420" y="70">02</text><text x="700" y="70">03</text><text x="980" y="70">04</text>
            <text x="980" y="190">05</text><text x="700" y="190">06</text><text x="420" y="190">07</text><text x="140" y="190">08</text>
          </g>
          <g fill="#5D6875" font-family="IBM Plex Sans, Arial, sans-serif" font-size="13" text-anchor="middle">
            <text x="140" y="30">ИНТЕРЕСЫ</text><text x="420" y="30">ПРОФЕССИИ</text><text x="700" y="30">ОПЫТ</text><text x="980" y="30">ОБУЧЕНИЕ</text>
            <text x="980" y="235">ПЛАН</text><text x="700" y="235">ДОСТИЖЕНИЯ</text><text x="420" y="235">ВОЗМОЖНОСТИ</text><text x="140" y="235">ПОСТУПЛЕНИЕ</text>
          </g>
        </svg>
      </div>
      <div class="platform-map-grid">
        <article class="platform-map-item"><span>01</span><div><h3>Профориентация</h3><p>Ответь на вопросы о своих интересах, привычных способах решения задач и предпочтениях. Получи направления для дальнейшего исследования.</p></div><button data-page="orientation">Пройти диагностику →</button></article>
        <article class="platform-map-item"><span>02</span><div><h3>Профессиональное направление</h3><p>Изучи реальные профессиональные области, задачи специалистов и знания, которые применяются в работе.</p></div><button data-page="professions">Изучить профессии →</button></article>
        <article class="platform-map-item"><span>03</span><div><h3>Практика и проекты</h3><p>Попробуй учебные задания, проверь интерес на практике и создай проекты, которые можно сохранить в портфолио.</p></div><button data-page="practice">Перейти к практике →</button></article>
        <article class="platform-map-item"><span>04</span><div><h3>Образование</h3><p>Найди курсы, кружки и образовательные программы. Проверяй даты, условия участия и информацию у организаторов.</p></div><button data-page="education">Подобрать обучение →</button></article>
        <article class="platform-map-item"><span>05</span><div><h3>Мой маршрут</h3><p>Составь личный план: поставь учебные цели, запиши следующие действия и отмечай выполненные шаги.</p></div><button data-page="route">Составить маршрут →</button></article>
        <article class="platform-map-item"><span>06</span><div><h3>Портфолио</h3><p>Собирай проекты, олимпиады, сертификаты и другие достижения. Подготовь материалы для представления своих результатов.</p></div><button data-page="portfolio">Открыть портфолио →</button></article>
        <article class="platform-map-item"><span>07</span><div><h3>Возможности</h3><p>Отслеживай олимпиады, конкурсы, экскурсии и мероприятия, которые помогают получить новый опыт.</p></div><button data-page="opportunities">Найти возможности →</button></article>
        <article class="platform-map-item"><span>08</span><div><h3>Поступление</h3><p>Сравнивай учебные заведения и программы, изучай вступительные требования, экзамены и сроки приёма.</p></div><button data-page="admission">Изучить поступление →</button></article>
      </div>
      <p class="platform-map-note">Разделы можно использовать в удобном порядке. Схема показывает возможную последовательность работы, а не обязательный маршрут.</p>
    </section>
    <section class="home-start" aria-labelledby="home-start-title">
      <div class="home-section-heading">
        <p class="home-kicker">С ЧЕГО НАЧАТЬ</p>
        <h2 id="home-start-title">Выбери задачу на сейчас</h2>
        <p>Необязательно изучать всё сразу. Начни с одного шага — к остальным разделам можно вернуться позже.</p>
      </div>
      <article class="home-interest">
        <div class="home-interest-copy">
          <span class="home-overline">ИНТЕРЕСЫ И ПРОФЕССИИ</span>
          <h3>Разобраться, что тебе подходит</h3>
          <p>В диагностике 15 вопросов о занятиях, решении задач и предпочтениях в работе. В результате будут три направления, которые чаще встречались в твоих ответах. Это подсказка для поиска, а не окончательный выбор профессии.</p>
          <div class="home-links">
            <button class="inline-link" data-page="orientation">Начать диагностику <span aria-hidden="true">→</span></button>
            <button class="inline-link" data-page="professions">Сравнить профессии <span aria-hidden="true">→</span></button>
          </div>
        </div>
        <div class="home-question-preview" aria-label="Пример вопроса диагностики">
          <div class="home-preview-top"><span>ПРИМЕР ВОПРОСА</span><span>01 / 15</span></div>
          <h4>Какую задачу ты бы выбрал?</h4>
          <div class="home-answer"><b>А</b><span>Разобраться, почему устройство работает неправильно</span></div>
          <div class="home-answer"><b>Б</b><span>Придумать, как сделать сервис удобнее</span></div>
          <div class="home-answer"><b>В</b><span>Найти закономерность в данных</span></div>
          <p>В тесте нет правильного варианта. Выбирай то, что действительно тебе ближе.</p>
        </div>
      </article>
      <article class="home-practice">
        <div class="home-practice-copy">
          <span class="home-overline">ПРАКТИКА</span>
          <h3>Проверить интерес на небольшом проекте</h3>
          <p>Выбери задание, попробуй выполнить его и сохрани результат. Так проще понять, нравится ли тебе сама работа, а не только название профессии.</p>
          <button class="inline-link" data-page="practice">Посмотреть задания <span aria-hidden="true">→</span></button>
        </div>
        <div class="home-project-preview">
          <div class="home-project-meta"><span>ПРИМЕР УЧЕБНОГО ПРОЕКТА</span><span>WEB</span></div>
          <h4>Умный список дел</h4>
          <p>Страница, которая сортирует задачи по сроку и важности.</p>
          <div class="home-project-bottom"><span>JavaScript</span><span>Интерфейс</span><span>Логика</span></div>
        </div>
      </article>
      <article class="home-portfolio">
        <div class="home-portfolio-copy">
          <span class="home-overline">ПОРТФОЛИО И ПОСТУПЛЕНИЕ</span>
          <h3>Сохранять результаты по мере работы</h3>
          <p>Добавляй проекты, олимпиады и сертификаты. Записывай учебные заведения и требования, которые нужно проверить. В маршруте отмечай уже выполненные шаги.</p>
          <div class="home-links">
            <button class="inline-link" data-page="portfolio">Перейти в портфолио <span aria-hidden="true">→</span></button>
            <button class="inline-link" data-page="route">Открыть маршрут <span aria-hidden="true">→</span></button>
          </div>
        </div>
        <div class="home-achievement-preview">
          <div class="home-achievement-stamp">ЗАПИСЬ В ПОРТФОЛИО</div>
          <h4>Олимпиада по информатике</h4>
          <p>Школьный этап · 2026</p>
          <div class="home-achievement-detail"><strong>Результат: участник</strong><span>Можно приложить сертификат</span></div>
        </div>
      </article>
    </section>
    <section class="home-more" aria-labelledby="home-more-title">
      <div class="home-more-intro">
        <p class="home-kicker">ДРУГИЕ РАЗДЕЛЫ</p>
        <h2 id="home-more-title">Когда понадобится следующий шаг</h2>
        <p>Подбери обучение, найди конкурс или проверь требования учебного заведения.</p>
      </div>
      <div class="home-more-links">
        <button data-page="education"><span>Образование</span><small>Курсы и учебные программы</small><b aria-hidden="true">↗</b></button>
        <button data-page="opportunities"><span>Возможности</span><small>Олимпиады, конкурсы и события</small><b aria-hidden="true">↗</b></button>
        <button data-page="admission"><span>Поступление</span><small>Учебные заведения и условия приёма</small><b aria-hidden="true">↗</b></button>
      </div>
    </section>`;
}
function renderOrientation() {
  const result = data.testResult;
  const hasNewResult = result && result.version === 2;

  app.innerHTML = `<section class="page">${pageHeader("orientation")}
    ${hasNewResult ? `
      <div class="result-box diagnostic-result">
        <span class="eyebrow">РЕЗУЛЬТАТ АНКЕТЫ</span>
        <h2>${escapeHTML(result.name)}</h2>
        <p>Ответы чаще относились к этим областям. Используй результат как подсказку для дальнейшего знакомства с профессиями, а не как оценку способностей или готовый выбор.</p>
        <h3>Направления, которые тебе интересны</h3>
        <div class="diagnostic-list">
          ${result.directions.map((item, index) => `
            <div class="diagnostic-row">
              <div class="diagnostic-row-label"><strong>${index + 1}. ${escapeHTML(item.name)}</strong><span>${item.percent}% ответов</span></div>
              <div class="progress-track"><div class="progress-fill" style="width:${item.percent}%"></div></div>
            </div>`).join("")}
        </div>
        <h3>Навыки и рабочие предпочтения</h3>
        <div class="diagnostic-tags">
          ${result.skills.map(item => `<span class="tag">${escapeHTML(item.name)}</span>`).join("")}
        </div>
        <p class="muted small">Проценты показывают долю выбранных ответов внутри этой анкеты. Это не научная диагностика и не измерение интеллекта или профессиональной пригодности.</p>
        <div class="notice"><strong>Что попробовать дальше:</strong> ${escapeHTML(result.nextStep)}</div>
        <button class="secondary-button" id="restart-quiz">Пройти диагностику заново</button>
        <button class="primary-button" data-page="professions">Посмотреть подходящие профессии</button>
      </div>` : result ? `
      <div class="result-box">
        <span class="eyebrow">ПРЕДЫДУЩИЙ РЕЗУЛЬТАТ</span>
        <h2>${escapeHTML(result.name)}</h2>
        <p>Это результат прежней короткой версии теста. Теперь доступна расширенная диагностика из трёх частей: интересы, мышление и навыки, предпочтения в работе.</p>
        <button class="primary-button" id="restart-quiz">Пройти расширенную диагностику</button>
      </div>` : `
      <div class="notice diagnostic-intro">
        <strong>15 вопросов · 3 части · около 5 минут</strong>
        <p>Вопросы касаются интересов, решения задач и предпочтений в работе. В конце появится список областей, которые можно изучить подробнее.</p>
      </div>
      <div id="quiz-container"></div>`}
  </section>`;

  if (!result) renderQuiz();
}

function renderQuiz() {
  const container = document.getElementById("quiz-container");
  if (!container) return;

  const index = Object.keys(quizAnswers).length;

  if (index >= quiz.length) {
    const interestScores = Object.fromEntries(Object.keys(fieldNames).map(key => [key, 0]));
    const skillScores = Object.fromEntries(Object.keys(skillNames).map(key => [key, 0]));

    Object.values(quizAnswers).forEach(answer => {
      const [interest, skill] = answer.split("|");
      if (Object.hasOwn(interestScores, interest)) interestScores[interest] += 1;
      if (Object.hasOwn(skillScores, skill)) skillScores[skill] += 1;
    });

    const directions = Object.entries(interestScores)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([key, score]) => ({
        key,
        name: fieldNames[key],
        score,
        percent: Math.round(score / quiz.length * 100)
      }));

    const skills = Object.entries(skillScores)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([key, score]) => ({ key, name: skillNames[key], score }));

    const best = directions[0];
    data.testResult = {
      version: 2,
      name: best.name,
      directions,
      skills,
      interestScores,
      skillScores,
      nextStep: "Для начала изучи одну профессию из области «" + fieldNames[best.key] + "» и выполни связанное с ней практическое задание."
    };

    if (!saveData()) return;
    renderOrientation();
    return;
  }

  const question = quiz[index];
  const sectionStart = quiz.findIndex(item => item.section === question.section);
  const sectionEnd = quiz.findLastIndex(item => item.section === question.section) + 1;
  const sectionNumber = [...new Set(quiz.map(item => item.section))].indexOf(question.section) + 1;
  const sectionCount = new Set(quiz.map(item => item.section)).size;

  container.innerHTML = `
    <div class="form-card diagnostic-card">
      <div class="diagnostic-meta">
        <span class="tag">Часть ${sectionNumber} из ${sectionCount}: ${escapeHTML(question.section)}</span>
        <span class="muted">Вопрос ${index + 1} из ${quiz.length}</span>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${Math.round(index / quiz.length * 100)}%"></div></div>
      <p class="muted small">Прогресс всей диагностики: ${Math.round(index / quiz.length * 100)}%</p>
      <h2 class="question-title">${escapeHTML(question.question)}</h2>
      <div class="option-list">
        ${question.options.map(([label, interest, skill]) => `
          <label class="option">
            <input type="radio" name="quiz-answer" value="${interest}|${skill}">
            <span>${escapeHTML(label)}</span>
          </label>`).join("")}
      </div>
      <button class="primary-button" id="quiz-next">${index === quiz.length - 1 ? "Получить результат" : "Следующий вопрос →"}</button>
      ${index > 0 ? '<button class="secondary-button" id="quiz-back">← Предыдущий вопрос</button>' : ""}
    </div>`;

  document.getElementById("quiz-next").addEventListener("click", () => {
    const selected = container.querySelector('input[name="quiz-answer"]:checked');
    if (!selected) {
      showNotice("Выбери один вариант ответа.");
      return;
    }
    quizAnswers[index] = selected.value;
    renderQuiz();
  });

  const backButton = document.getElementById("quiz-back");
  if (backButton) {
    backButton.addEventListener("click", () => {
      delete quizAnswers[index - 1];
      renderQuiz();
    });
  }
}

const PROFESSION_GROUPS = [
  "Все направления",
  "Технологии и инженерия",
  "Наука и медицина",
  "Бизнес и управление",
  "Дизайн и медиа",
  "Общество и образование"
];

let professionActiveGroup = "Все направления";
let professionVisibleCount = 8;
let professionSearchQuery = "";

function getProfessionGroup(item) {
  const text = `${item.name} ${item.field}`.toLowerCase();

  if (/бизнес|эконом|финанс|управлен|маркет|логист|предприним|персонал|продюсер/.test(text)) {
    return "Бизнес и управление";
  }
  if (/дизайн|медиа|фотограф|аниматор|журналист|переводчик|язык/.test(text)) {
    return "Дизайн и медиа";
  }
  if (/медицин|врач|стоматолог|ветеринар|фармацевт|психолог|образован|учител|преподавател|юрист|право|социальн/.test(text)) {
    return "Общество и образование";
  }
  if (/наук|эколог|биотех|биолог|генет|нейро|геолог|астроном|физик|химик|микробиолог|агроном|климат|гидролог/.test(text)) {
    return "Наука и медицина";
  }
  return "Технологии и инженерия";
}

function getProfessionMatches() {
  return professions.filter(item => {
    const matchesGroup = professionActiveGroup === "Все направления" ||
      getProfessionGroup(item) === professionActiveGroup;
    const searchable = `${item.name} ${item.field} ${item.description} ${item.skills}`.toLowerCase();
    return matchesGroup && searchable.includes(professionSearchQuery);
  });
}

function renderProfessions() {
  professionActiveGroup = "Все направления";
  professionVisibleCount = 8;
  professionSearchQuery = "";

  app.innerHTML = `<section class="page">${pageHeader("professions")}
    <div class="profession-toolbar">
      <label class="profession-search-label" for="profession-search">Поиск по каталогу</label>
      <input class="search-input" id="profession-search" type="search" placeholder="Например, инженер, дизайн, математика...">
      <div class="profession-filter-heading">
        <strong>Направления</strong>
        <span class="muted small">Выбери интересующую область</span>
      </div>
      <div class="profession-filters" id="profession-filters" aria-label="Фильтр по направлениям">
        ${PROFESSION_GROUPS.map((group, index) => `
          <button type="button" class="profession-filter${index === 0 ? " active" : ""}" data-profession-filter="${escapeHTML(group)}">${escapeHTML(group)}</button>
        `).join("")}
      </div>
      <div class="profession-results-count" id="profession-results-count" aria-live="polite"></div>
    </div>
    <div class="card-grid" id="profession-list"></div>
  </section>`;

  document.getElementById("profession-search").addEventListener("input", event => {
    professionSearchQuery = event.target.value.trim().toLowerCase();
    professionVisibleCount = 8;
    drawProfessions(getProfessionMatches());
  });

  document.getElementById("profession-filters").addEventListener("click", event => {
    const button = event.target.closest("[data-profession-filter]");
    if (!button) return;
    professionActiveGroup = button.dataset.professionFilter;
    professionVisibleCount = 8;
    document.querySelectorAll("[data-profession-filter]").forEach(item => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    drawProfessions(getProfessionMatches());
  });

  drawProfessions(getProfessionMatches());
}

function drawProfessions(items) {
  const list = document.getElementById("profession-list");
  if (!list) return;

  const count = document.getElementById("profession-results-count");
  if (count) {
    const label = professionActiveGroup === "Все направления"
      ? "Во всём каталоге"
      : professionActiveGroup;
    count.textContent = `${label} · найдено: ${items.length}`;
  }

  if (!items.length) {
    list.innerHTML = `<p class="empty-state">По этому запросу профессий не найдено. Попробуй изменить поиск или выбрать другое направление.</p>`;
    return;
  }

  const visibleItems = items.slice(0, professionVisibleCount);
  list.innerHTML = visibleItems.map(item => {
    const index = professions.indexOf(item);
    return `
      <button type="button" class="content-card profession-card" data-profession-open="${index}" aria-label="Подробнее о профессии: ${escapeHTML(item.name)}">
        <span class="tag">${escapeHTML(item.field)}</span>
        <h3>${escapeHTML(item.name)}</h3>
        <p>${escapeHTML(item.description)}</p>
        <p class="small profession-skills"><strong>Полезные навыки:</strong> ${escapeHTML(item.skills)}</p>
        <span class="profession-hint">Подробнее о профессии →</span>
      </button>`;
  }).join("");

  if (visibleItems.length < items.length) {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "secondary-button profession-more";
    more.textContent = `Показать ещё (${items.length - visibleItems.length})`;
    more.addEventListener("click", () => {
      professionVisibleCount += 8;
      drawProfessions(items);
    });
    list.appendChild(more);
  }
}

function drawProfessionDetails(index) {
  const item = professions[index];
  const list = document.getElementById("profession-list");
  if (!item || !list) return;

  list.innerHTML = `
    <article class="form-card profession-details">
      <span class="tag">${escapeHTML(item.field)}</span>
      <h2>${escapeHTML(item.name)}</h2>
      <p>${escapeHTML(item.description)}</p>
      <h3>Какие навыки пригодятся</h3>
      <p>${escapeHTML(item.skills)}</p>
      <p class="muted">Чтобы лучше понять эту профессию, изучи реальные задачи специалистов, попробуй учебный проект и оцени, насколько тебе интересна такая деятельность.</p>
      <button type="button" class="secondary-button" data-profession-back>← Назад к профессиям</button>
      <button type="button" class="primary-button" data-add-route="${escapeHTML(item.name)}">Добавить знакомство с профессией в мой маршрут</button>
    </article>`;
}

const practiceTasks = [
  ["Инженерия", "Придумай устройство, которое решает бытовую проблему. Нарисуй схему и опиши принцип работы."],
  ["IT", "Продумай идею приложения для школьников. Запиши его основные функции и нарисуй экран."],
  ["Наука", "Сформулируй исследовательский вопрос, гипотезу и план безопасного наблюдения."],
  ["Бизнес", "Придумай полезный продукт. Определи аудиторию, задачу и способ представить идею."],
  ["Дизайн", "Создай макет интерфейса приложения и объясни, почему он удобен."]
];

function renderPractice() {
  app.innerHTML = `<section class="page">${pageHeader("practice")}
    <div class="card-grid">
      ${practiceTasks.map(([field, task]) => `
        <article class="content-card">
          <span class="tag">${field}</span>
          <h3>Практическое задание</h3>
          <p>${task}</p>
          <button class="secondary-button" data-add-route="${escapeHTML(field)}">Добавить в маршрут</button>
        </article>`).join("")}
    </div>
    <div class="form-card">
      <h2>Мой практический результат</h2>
      <p class="muted">Опиши выполненное задание или собственную разработку. Запись появится в разделе «Портфолио».</p>
      <div class="form-group"><label for="practice-project-title">Название проекта</label><input id="practice-project-title" maxlength="100" placeholder="Например: макет умного дома"></div>
      <div class="form-group"><label for="practice-project-description">Что сделал и какой результат получил</label><textarea id="practice-project-description" maxlength="1500" placeholder="Опиши идею, свою работу, использованные навыки и результат"></textarea></div>
      <button class="primary-button" id="practice-project-save">Сохранить в портфолио</button>
    </div>
  </section>`;
  document.getElementById("practice-project-save").addEventListener("click", () => {
    const title = document.getElementById("practice-project-title").value.trim();
    const description = document.getElementById("practice-project-description").value.trim();
    if (!title) return showNotice("Укажи название проекта.");
    data.projects.push({ id: createId(), title, description });
    if (!saveData()) { data.projects.pop(); return; }
    document.getElementById("practice-project-title").value = "";
    document.getElementById("practice-project-description").value = "";
    showNotice("Проект сохранён в портфолио.");
  });
}

function renderEducation() {
  const key = "navigator_education_v1";
  const officialStarterCatalog = [
    { id: "starter-code-future-2026", title: "Код будущего — программирование, ИИ и робототехника", kind: "Образовательная программа", organizer: "Операторы проекта «Код будущего»", direction: "Информатика, программирование, искусственный интеллект, робототехника", age: "8–11 класс; условия для граждан РФ", dates: "Учебный год 2026/27; наличие мест и приём заявок проверяй на странице проекта", cost: "Бесплатно при соответствии условиям проекта", conditions: "Заявка подаётся через Госуслуги. Доступны онлайн- и очные программы; проверь требования конкретного курса.", source: "https://futurecode.uchi.ru/", addedAt: "2026-09-01T00:00:00.000Z" },
    { id: "starter-sirius-courses", title: "Сириус.Курсы — предметные онлайн-курсы", kind: "Курс", organizer: "Образовательный центр «Сириус»", direction: "Математика, информатика, физика, химия, биология, лингвистика, искусственный интеллект", age: "Школьники; требования зависят от курса", dates: "Каталог доступен онлайн; сроки и доступность уточняй на странице курса", cost: "Бесплатно для представленных школьных курсов", conditions: "Выбери предмет и проверь уровень, расписание и условия регистрации на странице курса.", source: "https://edu.sirius.online/", addedAt: "2026-11-09T00:00:00.000Z" },
    { id: "starter-tbank-school", title: "Образовательные проекты Т-Банка для школьников", kind: "Курс", organizer: "Т-Банк", direction: "Математика, информатика, физика, анализ данных", age: "4–11 класс; уровень зависит от программы", dates: "Текущий каталог; даты отдельных программ проверяй на сайте", cost: "Бесплатно", conditions: "Есть онлайн- и офлайн-форматы; для некоторых программ предусмотрен отбор.", source: "https://education.tbank.ru/school/", addedAt: "2026-11-09T00:00:00.000Z" }
  ];
  const storedItems = readStorage(key, null);
  let items = Array.isArray(storedItems) ? storedItems : officialStarterCatalog;
  const kinds = ["Курс", "Кружок", "Образовательная программа", "Летняя школа", "Самостоятельное обучение"];
  app.innerHTML = `<section class="page">${pageHeader("education")}
    <div class="notice">Добавляй только те программы, у которых ты проверил организатора, сроки и условия на официальной странице. Платформа пока не подключена к автоматическому каталогу.</div>
    <div class="form-card"><h2>Добавить обучение</h2>
      <div class="form-group"><label for="edu-title">Название</label><input id="edu-title" maxlength="140" placeholder="Название курса или программы"></div>
      <div class="form-group"><label for="edu-kind">Тип</label><select id="edu-kind">${kinds.map(x => `<option>${x}</option>`).join("")}</select></div>
      <div class="form-group"><label for="edu-organizer">Организатор</label><input id="edu-organizer" maxlength="120" placeholder="Школа, университет, образовательная платформа"></div>
      <div class="form-group"><label for="edu-direction">Направление</label><input id="edu-direction" maxlength="100" placeholder="Например: инженерия, программирование"></div>
      <div class="form-group"><label for="edu-age">Возраст или класс</label><input id="edu-age" maxlength="80" placeholder="Например: 8–11 класс"></div>
      <div class="form-group"><label for="edu-dates">Сроки проведения</label><input id="edu-dates" maxlength="100" placeholder="Даты или период"></div>
      <div class="form-group"><label for="edu-cost">Стоимость</label><input id="edu-cost" maxlength="80" placeholder="Бесплатно / стоимость / не указана"></div>
      <div class="form-group"><label for="edu-conditions">Условия участия</label><textarea id="edu-conditions" maxlength="700" placeholder="Отбор, регистрация, необходимые знания"></textarea></div>
      <div class="form-group"><label for="edu-source">Официальная страница</label><input id="edu-source" type="url" maxlength="500" placeholder="https://..."></div>
      <button class="primary-button" id="edu-add">Сохранить программу</button>
    </div>
    <div class="form-card"><h2>Подбор курсов по предмету или направлению</h2>
      <div class="form-group"><label for="edu-filter">Что выбрал ученик?</label><select id="edu-filter">
        <option value="all">Все направления</option><option value="math">Математика</option><option value="physics">Физика</option>
        <option value="informatics">Информатика и программирование</option><option value="biology">Биология</option><option value="chemistry">Химия</option>
        <option value="engineering">Инженерия и робототехника</option><option value="science">Наука</option><option value="business">Бизнес и экономика</option>
        <option value="design">Дизайн</option><option value="languages">Иностранные языки</option></select></div>
      <div id="education-recommendations" aria-live="polite"></div></div>
    <div class="form-card"><h2>Мой список обучения</h2><div id="education-list"></div></div>
    <div class="card-grid">
      <article class="content-card"><h3>Школьное обучение</h3><p>Профильные классы, предметы и углублённая подготовка.</p></article>
      <article class="content-card"><h3>Дополнительное образование</h3><p>Курсы, кружки, образовательные центры и онлайн-программы.</p></article>
      <article class="content-card"><h3>Самостоятельное развитие</h3><p>Учебные материалы, видеоуроки и индивидуальные планы.</p></article>
      <article class="content-card"><h3>Образовательные программы</h3><p>Летние школы, интенсивы и профильные смены.</p></article>
    </div></section>`;
  const draw = () => {
    const selected = document.getElementById("edu-filter").value;
    const termsBySubject = {
      math: ["математ", "алгебр", "геометр", "math"], physics: ["физик", "механик", "physics"],
      informatics: ["информат", "программ", "python", "c++", "javascript", "it"],
      biology: ["биолог", "биотех", "генет", "biology"], chemistry: ["хими", "chemistry"],
      engineering: ["инженер", "робот", "конструкт", "техник", "моделир"],
      science: ["наук", "исследован", "лаборатор", "science"],
      business: ["бизнес", "эконом", "предприним", "финанс", "управлен"],
      design: ["дизайн", "график", "интерфейс", "ux", "ui"],
      languages: ["англий", "иностран", "язык", "english"]
    };
    const terms = termsBySubject[selected] || [];
    const recommendations = document.getElementById("education-recommendations");
    const matching = items.filter(item => selected === "all" || terms.some(term =>
      [item.title, item.direction, item.organizer, item.conditions].join(" ").toLowerCase().includes(term)
    ));
    recommendations.innerHTML = matching.length
      ? matching.map(item => `<article class="content-card"><h3>${escapeHTML(item.title)}</h3><p><strong>Организатор:</strong> ${escapeHTML(item.organizer || "Не указан")}</p><p><strong>Направление:</strong> ${escapeHTML(item.direction || "Не указано")} · <strong>Сроки:</strong> ${escapeHTML(item.dates || "Не указаны")}</p><p><strong>Возраст/класс:</strong> ${escapeHTML(item.age || "Не указано")} · <strong>Стоимость:</strong> ${escapeHTML(item.cost || "Не указана")}</p><a href="${escapeHTML(item.source)}" target="_blank" rel="noopener noreferrer">Официальная страница</a></article>`).join("")
      : `<p class="empty-state">${items.length ? "В каталоге пока нет курсов по этому выбору." : "Проверенных курсов пока нет. После добавления они будут автоматически подбираться по предмету или направлению."}</p>`;
    const list = document.getElementById("education-list");
    if (!list) return;
    list.innerHTML = items.length ? items.map((item, i) => `<article class="content-card">
      <div class="list-row"><h3>${escapeHTML(item.title)}</h3><span class="tag">${escapeHTML(item.kind)}</span></div>
      <p><strong>Организатор:</strong> ${escapeHTML(item.organizer || "Не указан")}</p>
      <p><strong>Направление:</strong> ${escapeHTML(item.direction || "Не указано")}</p>
      <p><strong>Возраст/класс:</strong> ${escapeHTML(item.age || "Не указано")} · <strong>Сроки:</strong> ${escapeHTML(item.dates || "Не указаны")}</p>
      <p><strong>Стоимость:</strong> ${escapeHTML(item.cost || "Не указана")}</p><p>${escapeHTML(item.conditions || "")}</p>
      <a href="${escapeHTML(item.source)}" target="_blank" rel="noopener noreferrer">Официальная страница</a>
      <button class="danger-button" data-edu-delete="${i}">Удалить из списка</button></article>`).join("") : '<p class="empty-state">Пока ничего не добавлено. Сохраняй проверенные курсы и программы.</p>';
  };
  document.getElementById("edu-filter").addEventListener("change", draw);
  document.getElementById("edu-add").addEventListener("click", () => {
    const get = id => document.getElementById(id).value.trim();
    const title = get("edu-title"), organizer = get("edu-organizer"), source = get("edu-source");
    let parsed; try { parsed = new URL(source); } catch { return showNotice("Укажи корректную ссылку на официальную страницу."); }
    if (!title || !organizer || !["https:", "http:"].includes(parsed.protocol)) return showNotice("Заполни название, организатора и официальную ссылку.");
    items.push({ id: createId(), title, kind: get("edu-kind"), organizer, direction: get("edu-direction"), age: get("edu-age"), dates: get("edu-dates"), cost: get("edu-cost"), conditions: get("edu-conditions"), source, addedAt: new Date().toISOString() });
    try { localStorage.setItem(key, JSON.stringify(items)); } catch { items.pop(); return showNotice("Не удалось сохранить запись. Возможно, закончилось место в браузере."); }
    ["edu-title","edu-organizer","edu-direction","edu-age","edu-dates","edu-cost","edu-conditions","edu-source"].forEach(id => document.getElementById(id).value = "");
    draw();
    showNotice("Курс добавлен в твой список.");
  });
  draw();
}

function renderRoute() {
  app.innerHTML = `<section class="page">${pageHeader("route")}
    <div class="form-card">
      <h2>Добавить шаг</h2>
      <div class="inline-form">
        <input id="route-input" maxlength="120" placeholder="Например: изучить основы программирования">
        <button class="primary-button" id="route-add">Добавить</button>
      </div>
    </div>
    <div class="form-card">
      <h2>Мой план</h2>
      <div id="route-list"></div>
    </div>
  </section>`;

  drawRoute();

  document.getElementById("route-add").addEventListener("click", () => {
    const input = document.getElementById("route-input");
    const title = input.value.trim();
    if (!title) return;

    data.route.push({ id: createId(), title, done: false });
    if (!saveData()) { data.route.pop(); return; }
    input.value = "";
    drawRoute();
    showNotice("Шаг добавлен в твой маршрут.");
  });
}

function drawRoute() {
  const list = document.getElementById("route-list");
  if (!list) return;

  list.innerHTML = data.route.length ? data.route.map(item => `
    <div class="list-row">
      <label class="check-row">
        <input type="checkbox" data-route-check="${item.id}" ${item.done ? "checked" : ""}>
        <span>${escapeHTML(item.title)}</span>
      </label>
      <button class="danger-button" data-route-delete="${item.id}">Удалить</button>
    </div>`).join("") : `<p class="empty-state">Пока нет шагов. Добавь первый пункт своего маршрута.</p>`;
}

function renderPortfolio() {
  const profile = { city: "", school: "", interests: "", skills: "", photo: "", ...(data.profile || {}) };
  data.profile = profile;
  if (!Array.isArray(data.courses)) data.courses = [];
  app.innerHTML = `<section class="page">${pageHeader("portfolio")}
    <div class="form-card">
      <h2>Анкета ученика</h2>
      <div class="form-group"><label for="profile-name">ФИО или имя для портфолио</label><input id="profile-name" maxlength="100" value="${escapeHTML(profile.name)}"></div>
      <div class="form-group"><label for="profile-grade">Класс или курс</label><input id="profile-grade" maxlength="30" value="${escapeHTML(profile.grade)}"></div>
      <div class="form-group"><label for="profile-school">Школа / учебное заведение</label><input id="profile-school" maxlength="160" value="${escapeHTML(profile.school)}"></div>
      <div class="form-group"><label for="profile-city">Город</label><input id="profile-city" maxlength="100" value="${escapeHTML(profile.city)}"></div>
      <div class="form-group"><label for="profile-interests">Интересующие направления</label><textarea id="profile-interests" maxlength="500">${escapeHTML(profile.interests)}</textarea></div>
      <div class="form-group"><label for="profile-skills">Навыки и дисциплины</label><textarea id="profile-skills" maxlength="500">${escapeHTML(profile.skills)}</textarea></div>
      <div class="form-group"><label for="profile-photo">Фотография для портфолио</label><input id="profile-photo" type="file" accept="image/*">${profile.photo ? '<img class="certificate-preview" src="' + escapeHTML(profile.photo) + '" alt="Фото ученика">' : '<span class="muted small">Можно добавить фотографию, она сохранится вместе с анкетой.</span>'}</div>
      <button class="primary-button" id="profile-save">Сохранить анкету</button>
    </div>
    <div class="form-card" id="project-form">
      <h2>Проекты и практические работы</h2>
      <input id="project-edit-id" type="hidden">
      <div class="form-group"><label for="project-title">Название проекта</label><input id="project-title" maxlength="140"></div>
      <div class="form-group"><label for="project-description">Описание, цель и личный вклад</label><textarea id="project-description" maxlength="2500"></textarea></div>
      <div class="form-group"><label for="project-result">Результат / что получилось</label><textarea id="project-result" maxlength="1200"></textarea></div>
      <div class="form-group"><label for="project-skills">Какие навыки и инструменты использовал</label><input id="project-skills" maxlength="500" placeholder="Например: Python, 3D-моделирование, командная работа"></div>
      <div class="form-group"><label for="project-date">Дата или год выполнения</label><input id="project-date" maxlength="40" placeholder="Например: 2026"></div>
      <div class="form-group"><label for="project-photo">Фото / изображение результата</label><input id="project-photo" type="file" accept="image/*"><span class="muted small">Можно приложить фотографию макета, скриншот или изображение результата.</span></div>
      <div class="row wrap"><button class="primary-button" id="project-add">Добавить проект</button><button class="secondary-button" id="project-cancel-edit" type="button" hidden>Отменить редактирование</button></div>
      <div id="project-list"></div>
    </div>
    <div class="form-card" id="achievement-form">
      <h2>Олимпиады, конкурсы и достижения</h2>
      <input id="achievement-edit-id" type="hidden">
      <div class="form-group"><label for="achievement-title">Название олимпиады или конкурса</label><input id="achievement-title" maxlength="160" placeholder="Можно ввести своё название"></div>
      <div class="form-group"><label for="achievement-subject">Предмет / направление</label><input id="achievement-subject" list="achievement-subject-options" maxlength="100" placeholder="Выбери или введи своё"><datalist id="achievement-subject-options"><option>Математика</option><option>Физика</option><option>Информатика</option><option>Химия</option><option>Биология</option><option>Русский язык</option><option>Иностранный язык</option><option>История</option><option>Обществознание</option><option>Инженерия и технологии</option><option>Робототехника</option><option>Программирование</option><option>Другое</option></datalist></div>
      <div class="form-group"><label for="achievement-grade">Класс участия</label><input id="achievement-grade" list="achievement-grade-options" maxlength="30" placeholder="Выбери или введи свой класс"><datalist id="achievement-grade-options">${Array.from({length:11},(_,i)=>'<option value="' + (i+1) + ' класс">').join("")}</datalist></div>
      <div class="form-group"><label for="achievement-stage">Этап / уровень</label><input id="achievement-stage" list="achievement-stage-options" maxlength="80" placeholder="Выбери или введи свой этап"><datalist id="achievement-stage-options"><option>Школьный</option><option>Муниципальный</option><option>Региональный</option><option>Заключительный</option><option>Всероссийский</option><option>Международный</option><option>Отборочный</option><option>Другой</option></datalist></div>
      <div class="form-group"><label for="achievement-result">Результат</label><input id="achievement-result" list="achievement-result-options" maxlength="80" placeholder="Выбери или введи свой результат"><datalist id="achievement-result-options"><option>Участник</option><option>Призёр</option><option>Победитель</option><option>Дипломант</option><option>Финалист</option><option>Лауреат</option><option>Другое</option></datalist></div>
      <div class="form-group"><label for="achievement-year">Год участия</label><input id="achievement-year" maxlength="4" inputmode="numeric" placeholder="Например: 2026"></div>
      <div class="form-group"><label for="achievement-photo">Фото грамоты, диплома или сертификата</label><input id="achievement-photo" type="file" accept="image/*"><span class="muted small">Изображение будет уменьшено перед сохранением.</span></div>
      <div class="row wrap"><button class="primary-button" id="achievement-add">Сохранить достижение</button><button class="secondary-button" id="achievement-cancel-edit" type="button" hidden>Отменить редактирование</button></div>
      <div id="achievement-list"></div>
    </div>
    <div class="form-card" id="course-form">
      <h2>Курсы, программы и сертификаты</h2>
      <input id="course-edit-id" type="hidden">
      <div class="form-group"><label for="course-title">Название курса или программы</label><input id="course-title" maxlength="160"></div>
      <div class="form-group"><label for="course-organization">Организатор / образовательная площадка</label><input id="course-organization" maxlength="160"></div>
      <div class="form-group"><label for="course-date">Дата или год завершения</label><input id="course-date" maxlength="40" placeholder="Например: 2026"></div>
      <div class="form-group"><label for="course-photo">Фото сертификата</label><input id="course-photo" type="file" accept="image/*"></div>
      <div class="row wrap"><button class="primary-button" id="course-add">Добавить курс / сертификат</button><button class="secondary-button" id="course-cancel-edit" type="button" hidden>Отменить редактирование</button></div>
      <div id="course-list"></div>
    </div>
    <div class="form-card">
      <h2>Экспорт и сохранение портфолио</h2>
      <p class="muted small">Word — редактируемый документ. PDF — через окно печати. В документы включаются анкета, проекты, олимпиады, курсы и приложенные изображения. TXT — текстовая версия. JSON — резервная копия для переноса или восстановления данных.</p>
      <div class="export-actions">
        <button class="primary-button" id="portfolio-word">Подготовить Word (.docx)</button>
        <button class="secondary-button" id="portfolio-pdf">Подготовить PDF</button>
        <div id="portfolio-export-result" class="portfolio-export-result" aria-live="polite"></div>
        <button class="secondary-button" id="portfolio-text">Скачать текст портфолио (TXT)</button>
        <button class="secondary-button" id="export-data">Скачать резервную копию (JSON)</button>
      </div>
      <button class="danger-button" id="clear-data">Удалить все данные на этом устройстве</button>
    </div>
    <p class="notice">Данные сохраняются в этом браузере на текущем устройстве. Они не отправляются на сервер и не синхронизируются. Перед очисткой данных сайта скачай резервную копию.</p>
  </section>`;

  const value = id => document.getElementById(id).value.trim();
  const filePhoto = async id => {
    const file = document.getElementById(id).files?.[0];
    if (!file) return "";
    if (!file.type.startsWith("image/")) throw new Error("Выбери файл изображения.");
    if (file.size > 8 * 1024 * 1024) throw new Error("Файл слишком большой. Выбери изображение до 8 МБ.");
    return compressCertificateImage(file);
  };
  document.getElementById("profile-save").addEventListener("click", async () => {
    let photo = profile.photo || "";
    try { photo = (await filePhoto("profile-photo")) || photo; }
    catch (error) { return showNotice(error.message, "error"); }
    data.profile = {
      name: value("profile-name"), grade: value("profile-grade"), school: value("profile-school"),
      city: value("profile-city"), interests: value("profile-interests"), skills: value("profile-skills"), photo
    };
    if (saveData()) { showNotice("Анкета сохранена."); renderPortfolio(); }
  });

  document.getElementById("project-add").addEventListener("click", async () => {
    const title = value("project-title");
    if (!title) return showNotice("Укажи название проекта.");
    let photo = "";
    try { photo = await filePhoto("project-photo"); }
    catch (error) { return showNotice(error.message, "error"); }
    const id = value("project-edit-id");
    const item = { id: id || createId(), title, description: value("project-description"), result: value("project-result"), skills: value("project-skills"), date: value("project-date"), photo: photo || (data.projects.find(x => x.id === id)?.photo || "") };
    const previous = data.projects.slice();
    if (id) data.projects = data.projects.map(x => x.id === id ? item : x);
    else data.projects.push(item);
    if (!saveData()) { data.projects = previous; return; }
    showNotice(id ? "Изменения проекта сохранены." : "Проект добавлен в портфолио.");
    renderPortfolio();
  });

  document.getElementById("achievement-add").addEventListener("click", async () => {
    const title = value("achievement-title");
    if (!title) return showNotice("Укажи название олимпиады или конкурса.");
    const year = value("achievement-year");
    if (year && !/^(19|20)\d{2}$/.test(year)) return showNotice("Укажи год в формате 2026.");
    let photo = "";
    try { photo = await filePhoto("achievement-photo"); }
    catch (error) { return showNotice(error.message, "error"); }
    const id = value("achievement-edit-id");
    const old = data.achievements.find(x => x.id === id);
    const item = { id: id || createId(), title, subject: value("achievement-subject"), grade: value("achievement-grade"), stage: value("achievement-stage"), result: value("achievement-result"), year, photo: photo || old?.photo || "" };
    const previous = data.achievements.slice();
    if (id) data.achievements = data.achievements.map(x => x.id === id ? item : x);
    else data.achievements.push(item);
    if (!saveData()) { data.achievements = previous; return; }
    showNotice(id ? "Изменения достижения сохранены." : "Достижение добавлено в портфолио.");
    renderPortfolio();
  });

  document.getElementById("course-add").addEventListener("click", async () => {
    const title = value("course-title");
    if (!title) return showNotice("Укажи название курса или программы.");
    let photo = "";
    try { photo = await filePhoto("course-photo"); }
    catch (error) { return showNotice(error.message, "error"); }
    const id = value("course-edit-id");
    const old = data.courses.find(x => x.id === id);
    const item = { id: id || createId(), title, organization: value("course-organization"), date: value("course-date"), photo: photo || old?.photo || "" };
    const previous = data.courses.slice();
    if (id) data.courses = data.courses.map(x => x.id === id ? item : x);
    else data.courses.push(item);
    if (!saveData()) { data.courses = previous; return; }
    showNotice(id ? "Изменения записи сохранены." : "Курс или сертификат добавлен.");
    renderPortfolio();
  });

  document.getElementById("project-cancel-edit").addEventListener("click", () => renderPortfolio());
  document.getElementById("achievement-cancel-edit").addEventListener("click", () => renderPortfolio());
  document.getElementById("course-cancel-edit").addEventListener("click", () => renderPortfolio());
  document.getElementById("portfolio-word").addEventListener("click", exportPortfolioWord);
  document.getElementById("portfolio-pdf").addEventListener("click", printPortfolio);
  document.getElementById("portfolio-text").addEventListener("click", exportPortfolioText);
  document.getElementById("export-data").addEventListener("click", exportData);
  document.getElementById("clear-data").addEventListener("click", async () => {
    if (!await confirmInPage("Удалить все данные портфолио, маршрута, обучения и возможностей на этом устройстве? Перед удалением скачай резервную копию.")) return;
    data = JSON.parse(JSON.stringify(defaultData));
    ["navigator_universities_v1","navigator_education_v1","navigator_opportunities_v1"].forEach(key => { try { localStorage.removeItem(key); } catch {} });
    if (saveData()) { renderPortfolio(); showNotice("Данные на этом устройстве удалены."); }
  });
  drawProjects(); drawAchievements(); drawCourses();
}
function compressCertificateImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const image = new Image();
      image.onerror = reject;
      image.onload = () => {
        const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) return reject(new Error("Canvas unavailable"));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const result = canvas.toDataURL("image/jpeg", 0.65);
        if (result.length > 420000) return reject(new Error("Image too large after compression"));
        resolve(result);
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function getAchievementDetails(item) {
  return {
    title: item.title || "Достижение",
    subject: item.subject || "Не указан",
    grade: item.grade || "Не указан",
    stage: item.stage || "Не указан",
    result: item.result || "Не указан",
    year: item.year || ""
  };
}

function buildPortfolioHTML() {
  const p = data.profile || {};
  const field = (label, value, fallback) =>
    '<p class="profile-field"><strong>' + escapeHTML(label) + ':</strong> ' + escapeHTML(value || fallback || "Не заполнено") + '</p>';
  const projects = data.projects.map((item, i) =>
    '<article class="project-item"><h3>' + (i + 1) + '. ' + escapeHTML(item.title || "Проект") + '</h3><p>' +
    escapeHTML(item.description || "Описание не добавлено.") + '</p>' +
    (item.result ? '<p><strong>Результат:</strong> ' + escapeHTML(item.result) + '</p>' : '') +
    (item.skills ? '<p><strong>Навыки:</strong> ' + escapeHTML(item.skills) + '</p>' : '') +
    (item.date ? '<p class="meta">Дата: ' + escapeHTML(item.date) + '</p>' : '') +
    (item.photo ? '<img class="certificate" src="' + escapeHTML(item.photo) + '" alt="Результат проекта">' : '') + '</article>'
  ).join("");
  const achievements = data.achievements.map((item, i) => {
    const x = getAchievementDetails(item);
    return '<article class="achievement-item"><h3>' + (i + 1) + '. ' + escapeHTML(x.title) + '</h3><p class="meta">' +
      escapeHTML([x.subject, x.grade, x.stage, x.result, x.year].filter(Boolean).join(" · ")) + '</p>' +
      (item.photo ? '<img class="certificate" src="' + escapeHTML(item.photo) + '" alt="Грамота или сертификат: ' + escapeHTML(x.title) + '">' : '') +
      '</article>';
  }).join("");
  const courses = (data.courses || []).map((item, i) =>
    '<article class="achievement-item"><h3>' + (i + 1) + '. ' + escapeHTML(item.title || "Курс или программа") + '</h3><p class="meta">' +
    escapeHTML([item.organization, item.date].filter(Boolean).join(" · ")) + '</p>' +
    (item.photo ? '<img class="certificate" src="' + escapeHTML(item.photo) + '" alt="Сертификат: ' + escapeHTML(item.title || "") + '">' : '') + '</article>'
  ).join("");

  return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Портфолио ученика</title><style>' +
  '*{box-sizing:border-box}body{font-family:Arial,"Segoe UI",sans-serif;font-size:11pt;line-height:1.55;color:#202a38;max-width:178mm;margin:0 auto}' +
  '.cover{min-height:245mm;display:flex;flex-direction:column;justify-content:center;page-break-after:always;padding:18mm 10mm}' +
  '.brand{font-size:10pt;letter-spacing:2px;text-transform:uppercase;color:#2457a6;font-weight:bold;margin-bottom:28mm}' +
  'h1{font-size:29pt;line-height:1.15;color:#1d2938;margin:0 0 12mm;border-bottom:4px solid #2457a6;padding-bottom:8mm}' +
  '.cover-subtitle{font-size:15pt;color:#687586;margin-bottom:18mm}.cover-name{font-size:20pt;font-weight:bold;color:#2457a6;margin-bottom:5mm}.cover-meta{font-size:11pt;color:#687586}' +
  'h2{font-size:17pt;color:#2457a6;margin:17mm 0 7mm;padding-bottom:3mm;border-bottom:1.5px solid #cbd8e9;page-break-after:avoid}' +
  'h3{font-size:12pt;color:#1d2938;margin:8mm 0 2mm;page-break-after:avoid}p{margin:2mm 0 4mm}.profile-field{padding:2mm 0;border-bottom:1px solid #e8edf3}' +
  '.project-item,.achievement-item{margin:5mm 0 8mm;padding-bottom:4mm;border-bottom:1px solid #e1e7ef;break-inside:avoid;page-break-inside:avoid}' +
  '.meta{color:#687586;font-size:10pt}.certificate{display:block;max-width:100%;width:auto;height:auto;max-height:145mm;object-fit:contain;margin:5mm auto 2mm;break-inside:avoid;page-break-inside:avoid}.profile-photo{max-width:42mm;max-height:50mm;object-fit:cover;margin:0 auto 8mm}' +
  '.empty{color:#687586;font-style:italic}.generated{margin-top:18mm;padding-top:4mm;border-top:1px solid #dfe5ed;color:#687586;font-size:9pt}' +
  '@page{size:A4;margin:18mm 16mm}@media print{body{max-width:none}.cover{min-height:255mm}}' +
  '</style></head><body><section class="cover"><div class="brand">Навигатор будущего</div>' +
  (p.photo ? '<img class="profile-photo" src="' + escapeHTML(p.photo) + '" alt="Фотография ученика">' : '') +
  '<h1>Портфолио ученика</h1><div class="cover-subtitle">Проекты, олимпиады, курсы и другие достижения</div>' +
  '<div class="cover-name">' + escapeHTML(p.name || "Имя ученика") + '</div><div class="cover-meta">' +
  escapeHTML([p.grade, p.school, p.city].filter(Boolean).join(" · ") || "Класс · Учебное заведение · Город") +
  '</div></section><section><h2>1. Сведения об ученике</h2>' +
  field("ФИО", p.name) + field("Класс или курс", p.grade) + field("Учебное заведение", p.school) + field("Город", p.city) +
  field("Интересующие направления", p.interests, "Не указаны") + field("Навыки и дисциплины", p.skills, "Не указаны") +
  '</section><section><h2>2. Проекты и работы</h2>' +
  (projects || '<p class="empty">Проекты пока не добавлены.</p>') +
  '</section><section><h2>3. Олимпиады и достижения</h2>' +
  (achievements || '<p class="empty">Достижения пока не добавлены.</p>') +
  '</section><section><h2>4. Курсы, программы и сертификаты</h2>' +
  (courses || '<p class="empty">Курсы и сертификаты пока не добавлены.</p>') +
  '</section><p class="generated">Подготовлено в «Навигаторе будущего» · ' +
  new Date().toLocaleDateString("ru-RU") + '</p></body></html>';
}
function loadDocxLibrary() {
  if (window.docx && window.docx.Document && window.docx.Packer) return Promise.resolve(window.docx);
  if (window.__navigatorDocxPromise) return window.__navigatorDocxPromise;
  window.__navigatorDocxPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/docx@9.15.3/dist/index.iife.js";
    script.async = true;
    script.onload = () => {
      if (window.docx && window.docx.Document && window.docx.Packer) resolve(window.docx);
      else {
        window.__navigatorDocxPromise = null;
        reject(new Error("Библиотека Word загрузилась некорректно. Обнови страницу и попробуй ещё раз."));
      }
    };
    script.onerror = () => {
      window.__navigatorDocxPromise = null;
      reject(new Error("Не удалось загрузить модуль создания Word. Проверь подключение к интернету и попробуй ещё раз."));
    };
    document.head.appendChild(script);
  });
  return window.__navigatorDocxPromise;
}

function wordParagraph(docx, text, options = {}) {
  return new docx.Paragraph({
    spacing: { after: options.after === undefined ? 150 : options.after },
    alignment: options.alignment,
    children: [new docx.TextRun({
      text: String(text || ""),
      font: "Arial",
      size: options.size || 22,
      bold: Boolean(options.bold),
      color: options.color || "202A38"
    })]
  });
}

function wordHeading(docx, text, pageBreakBefore = false) {
  return new docx.Paragraph({
    pageBreakBefore,
    spacing: { before: 260, after: 140 },
    children: [new docx.TextRun({ text, font: "Arial", size: 30, bold: true, color: "2457A6" })]
  });
}

function dataUrlToBytes(dataUrl) {
  const match = /^data:image\/(?:jpeg|png);base64,(.+)$/i.exec(dataUrl || "");
  if (!match) throw new Error("Неподдерживаемый формат изображения.");
  const binary = atob(match[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function appendPortfolioDocxImage(docx, children, dataUrl, label) {
  if (!dataUrl) return;
  try {
    const bytes = dataUrlToBytes(dataUrl);
    const image = new Image();
    const dimensions = await new Promise((resolve, reject) => {
      image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
      image.onerror = reject;
      image.src = dataUrl;
    });
    const scale = Math.min(1, 500 / dimensions.width, 620 / dimensions.height);
    children.push(new docx.Paragraph({
      alignment: docx.AlignmentType.CENTER,
      spacing: { before: 80, after: 220 },
      children: [new docx.ImageRun({
        data: bytes,
        transformation: {
          width: Math.max(1, Math.round(dimensions.width * scale)),
          height: Math.max(1, Math.round(dimensions.height * scale))
        }
      })]
    }));
  } catch (error) {
    console.warn("Не удалось добавить изображение в DOCX:", label, error);
    children.push(wordParagraph(docx, "Не удалось включить изображение: " + (label || "файл"), { color: "687586" }));
  }
}

async function createPortfolioDocx() {
  const docx = await loadDocxLibrary();
  const p = data.profile || {};
  const children = [
    wordParagraph(docx, "НАВИГАТОР БУДУЩЕГО", { size: 20, bold: true, color: "2457A6", alignment: docx.AlignmentType.CENTER, after: 500 }),
    wordParagraph(docx, "ПОРТФОЛИО УЧЕНИКА", { size: 38, bold: true, color: "1D2938", alignment: docx.AlignmentType.CENTER, after: 280 }),
    wordParagraph(docx, "Проекты, олимпиады и другие достижения", { size: 22, color: "687586", alignment: docx.AlignmentType.CENTER, after: 900 }),
    wordParagraph(docx, p.name || "Имя ученика", { size: 30, bold: true, color: "2457A6", alignment: docx.AlignmentType.CENTER, after: 180 }),
    wordParagraph(docx, [p.grade, p.school, p.city].filter(Boolean).join(" · ") || "Класс · Учебное заведение · Город", { size: 20, color: "687586", alignment: docx.AlignmentType.CENTER, after: 300 }),
    wordHeading(docx, "1. Сведения об ученике", true)
  ];

  const profileFields = [
    ["ФИО", p.name], ["Класс или курс", p.grade], ["Учебное заведение", p.school],
    ["Город", p.city], ["Интересующие направления", p.interests], ["Навыки и дисциплины", p.skills]
  ];
  profileFields.forEach(([label, value]) => {
    children.push(new docx.Paragraph({
      spacing: { after: 130 },
      children: [
        new docx.TextRun({ text: label + ": ", bold: true, font: "Arial", size: 22, color: "2457A6" }),
        new docx.TextRun({ text: value || "Не указано", font: "Arial", size: 22, color: "202A38" })
      ]
    }));
  });

  await appendPortfolioDocxImage(docx, children, p.photo, "Фотография ученика");

  children.push(wordHeading(docx, "2. Проекты и работы"));
  if (!data.projects.length) children.push(wordParagraph(docx, "Проекты пока не добавлены.", { color: "687586" }));
  for (let index = 0; index < data.projects.length; index++) {
    const item = data.projects[index];
    children.push(wordParagraph(docx, (index + 1) + ". " + (item.title || "Проект"), { bold: true, color: "1D2938", after: 70 }));
    children.push(wordParagraph(docx, item.description || "Описание не добавлено.", { after: 100 }));
    if (item.result) children.push(wordParagraph(docx, "Результат: " + item.result, { after: 70 }));
    if (item.skills) children.push(wordParagraph(docx, "Навыки: " + item.skills, { after: 70 }));
    if (item.date) children.push(wordParagraph(docx, "Дата: " + item.date, { color: "687586", after: 70 }));
    await appendPortfolioDocxImage(docx, children, item.photo, "Результат проекта");
  }

  children.push(wordHeading(docx, "3. Олимпиады и достижения"));
  if (!data.achievements.length) children.push(wordParagraph(docx, "Достижения пока не добавлены.", { color: "687586" }));
  for (let index = 0; index < data.achievements.length; index++) {
    const item = data.achievements[index];
    const x = getAchievementDetails(item);
    children.push(wordParagraph(docx, (index + 1) + ". " + x.title, { bold: true, color: "1D2938", after: 70 }));
    children.push(wordParagraph(docx, [x.subject, x.grade, x.stage, x.result, x.year].filter(Boolean).join(" · "), { color: "687586", after: 100 }));
    await appendPortfolioDocxImage(docx, children, item.photo, "Грамота или диплом");
  }

  children.push(wordHeading(docx, "4. Курсы, программы и сертификаты"));
  if (!(data.courses || []).length) children.push(wordParagraph(docx, "Курсы и сертификаты пока не добавлены.", { color: "687586" }));
  for (let index = 0; index < (data.courses || []).length; index++) {
    const item = data.courses[index];
    children.push(wordParagraph(docx, (index + 1) + ". " + (item.title || "Курс или программа"), { bold: true, color: "1D2938", after: 70 }));
    children.push(wordParagraph(docx, [item.organization, item.date].filter(Boolean).join(" · "), { color: "687586", after: 100 }));
    await appendPortfolioDocxImage(docx, children, item.photo, "Сертификат курса");
  }

  children.push(wordParagraph(docx, "Подготовлено в «Навигаторе будущего» · " + new Date().toLocaleDateString("ru-RU"), { size: 18, color: "687586", after: 0 }));
  const document = new docx.Document({
    creator: "Навигатор будущего",
    title: "Портфолио ученика",
    description: "Личное образовательное портфолио ученика",
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 900, right: 900, bottom: 900, left: 900 } } },
      children
    }]
  });
  return docx.Packer.toBlob(document);
}

const portfolioDownloadUrls = [];

function offerBlobDownload(blob, filename, description) {
  const result = document.getElementById("portfolio-export-result");
  if (!result) {
    showNotice("Не найден блок для скачивания файла.", "error");
    return;
  }

  result.replaceChildren();
  portfolioDownloadUrls.forEach(url => URL.revokeObjectURL(url));
  portfolioDownloadUrls.length = 0;
  const url = URL.createObjectURL(blob);
  portfolioDownloadUrls.push(url);

  const message = document.createElement("p");
  message.className = "portfolio-export-message";
  message.textContent = description || "Файл подготовлен. Нажми на ссылку, чтобы открыть или сохранить его.";

  const link = document.createElement("a");
  link.className = "primary-button portfolio-file-link";
  link.href = url;
  link.download = filename;
  link.textContent = "Открыть / скачать файл";
  result.append(message, link);

  if (typeof File !== "undefined" && navigator.share && navigator.canShare) {
    try {
      const file = new File([blob], filename, { type: blob.type || "application/octet-stream" });
      if (navigator.canShare({ files: [file] })) {
        const share = document.createElement("button");
        share.type = "button";
        share.className = "secondary-button";
        share.textContent = "Поделиться файлом";
        share.addEventListener("click", async () => {
          try {
            await navigator.share({ files: [file], title: filename });
          } catch (error) {
            if (error.name !== "AbortError") showNotice("Не удалось открыть меню «Поделиться». Используй ссылку на файл.", "warning");
          }
        });
        result.append(share);
      }
    } catch (error) {
      console.warn("Передача файла через системное меню недоступна:", error);
    }
  }
}

async function exportPortfolioWord() {
  const button = document.getElementById("portfolio-word");
  if (button) { button.disabled = true; button.textContent = "Подготавливаю Word…"; }
  const result = document.getElementById("portfolio-export-result");
  if (result) result.replaceChildren();
  try {
    const blob = await createPortfolioDocx();
    offerBlobDownload(
      blob,
      "portfolio-navigator-future.docx",
      "Документ Word готов. Нажми на ссылку ниже, чтобы открыть или сохранить файл."
    );
    showNotice("Файл Word подготовлен. Используй появившуюся ссылку или кнопку «Поделиться файлом».");
  } catch (error) {
    console.error("Ошибка экспорта DOCX:", error);
    showNotice(error.message || "Не удалось создать документ Word. Попробуй ещё раз.", "error");
  } finally {
    if (button) { button.disabled = false; button.textContent = "Подготовить Word (.docx)"; }
  }
}

function printPortfolio() {
  const result = document.getElementById("portfolio-export-result");
  document.getElementById("portfolio-print-root")?.remove();
  document.getElementById("portfolio-print-style")?.remove();

  const parser = new DOMParser();
  const parsed = parser.parseFromString(buildPortfolioHTML(), "text/html");
  const root = document.createElement("div");
  root.id = "portfolio-print-root";
  root.innerHTML = parsed.body.innerHTML;
  const style = document.createElement("style");
  style.id = "portfolio-print-style";
  style.textContent = `
    #portfolio-print-root { display: none; }
    @media print {
      @page { size: A4; margin: 18mm 16mm; }
      html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
      body > *:not(#portfolio-print-root) { display: none !important; }
      #portfolio-print-root { display: block !important; position: static !important; width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; color: #202a38 !important; font-family: Arial, "Segoe UI", sans-serif !important; font-size: 11pt !important; line-height: 1.55 !important; }
      #portfolio-print-root * { box-sizing: border-box; }
      #portfolio-print-root .cover { min-height: 255mm; display: flex; flex-direction: column; justify-content: center; padding: 18mm 10mm; page-break-after: always; }
      #portfolio-print-root .brand { font-size: 10pt; letter-spacing: 2px; text-transform: uppercase; color: #2457a6; font-weight: bold; margin-bottom: 28mm; }
      #portfolio-print-root h1 { font-size: 29pt; line-height: 1.15; color: #1d2938; margin: 0 0 12mm; border-bottom: 4px solid #2457a6; padding-bottom: 8mm; }
      #portfolio-print-root .cover-subtitle { font-size: 15pt; color: #687586; margin-bottom: 18mm; }
      #portfolio-print-root .cover-name { font-size: 20pt; font-weight: bold; color: #2457a6; margin-bottom: 5mm; }
      #portfolio-print-root .cover-meta { font-size: 11pt; color: #687586; }
      #portfolio-print-root h2 { font-size: 17pt; color: #2457a6; margin: 17mm 0 7mm; padding-bottom: 3mm; border-bottom: 1.5px solid #cbd8e9; page-break-after: avoid; }
      #portfolio-print-root h3 { font-size: 12pt; color: #1d2938; margin: 8mm 0 2mm; page-break-after: avoid; }
      #portfolio-print-root p { margin: 2mm 0 4mm; }
      #portfolio-print-root .profile-field { padding: 2mm 0; border-bottom: 1px solid #e8edf3; }
      #portfolio-print-root .project-item, #portfolio-print-root .achievement-item { margin: 5mm 0 8mm; padding-bottom: 4mm; border-bottom: 1px solid #e1e7ef; break-inside: avoid; page-break-inside: avoid; }
      #portfolio-print-root .meta { color: #687586; font-size: 10pt; }
      #portfolio-print-root .certificate { display: block; max-width: 100%; width: auto; height: auto; max-height: 145mm; object-fit: contain; margin: 5mm auto 2mm; break-inside: avoid; page-break-inside: avoid; }
      #portfolio-print-root .empty { color: #687586; font-style: italic; }
      #portfolio-print-root .generated { margin-top: 18mm; padding-top: 4mm; border-top: 1px solid #dfe5ed; color: #687586; font-size: 9pt; }
    }
  `;
  document.head.appendChild(style);
  document.body.appendChild(root);

  const cleanup = () => {
    root.remove();
    style.remove();
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup, { once: true });

  if (result) {
    result.replaceChildren();
    const message = document.createElement("p");
    message.className = "portfolio-export-message";
    message.textContent = "Портфолио подготовлено. В системном окне печати выбери «Сохранить как PDF». На iPhone открой меню «Поделиться» в окне печати и выбери «Сохранить в Файлы».";
    result.append(message);
  }
  showNotice("Портфолио подготовлено к печати. Выбери сохранение в PDF в меню устройства.");
  const waitForImages = Promise.all(Array.from(root.querySelectorAll("img")).map(img =>
    img.complete ? Promise.resolve() : new Promise(resolve => {
      img.addEventListener("load", resolve, { once: true });
      img.addEventListener("error", resolve, { once: true });
    })
  ));
  Promise.all([waitForImages, document.fonts?.ready || Promise.resolve()]).then(() => {
    requestAnimationFrame(() => {
      try { window.print(); }
      catch (error) {
        cleanup();
        showNotice("Браузер не открыл печать. Попробуй открыть сайт в Safari или Chrome.", "warning");
      }
    });
  });
}

function exportPortfolioText() {
  const p = data.profile || {};
  const lines = ["ПОРТФОЛИО УЧЕНИКА", "", `ФИО: ${p.name || "Не заполнено"}`, `Класс: ${p.grade || "Не заполнено"}`, `Школа: ${p.school || "Не заполнено"}`, `Город: ${p.city || "Не заполнено"}`, `Интересы: ${p.interests || "Не указаны"}`, `Навыки: ${p.skills || "Не указаны"}`, "", "ПРОЕКТЫ"];
  data.projects.forEach((x,i) => lines.push(`${i+1}. ${x.title || "Проект"}`, x.description || "", x.result ? "Результат: " + x.result : "", x.skills ? "Навыки: " + x.skills : "", x.date ? "Дата: " + x.date : ""));
  lines.push("", "ОЛИМПИАДЫ, КОНКУРСЫ И ДОСТИЖЕНИЯ");
  data.achievements.forEach((item,i) => { const x=getAchievementDetails(item); lines.push(`${i+1}. ${x.title}`, [x.subject,x.grade,x.stage,x.result,x.year].filter(Boolean).join(" · ")); });
  lines.push("", "КУРСЫ, ПРОГРАММЫ И СЕРТИФИКАТЫ");
  (data.courses || []).forEach((item,i) => lines.push(`${i+1}. ${item.title || "Курс"}`, [item.organization,item.date].filter(Boolean).join(" · ")));
  const blob = new Blob(["\ufeff" + lines.filter((line,index) => line !== "" || lines[index-1] !== "").join("\n")], { type: "text/plain;charset=utf-8" });
  offerBlobDownload(blob, "portfolio-navigator-future.txt", "Текстовая версия полного портфолио готова.");
  showNotice("TXT-файл подготовлен. Сохрани его по ссылке или через меню «Поделиться».");
}
function drawProjects() {
  const list = document.getElementById("project-list");
  if (!list) return;
  list.innerHTML = data.projects.length ? data.projects.map(item => `
    <article class="content-card">
      <h3>${escapeHTML(item.title || "Проект")}</h3>
      <p>${escapeHTML(item.description || "Описание не добавлено.")}</p>
      ${item.result ? '<p><strong>Результат:</strong> ' + escapeHTML(item.result) + '</p>' : ''}
      ${item.skills ? '<p><strong>Навыки:</strong> ' + escapeHTML(item.skills) + '</p>' : ''}
      ${item.date ? '<p class="muted small">Дата: ' + escapeHTML(item.date) + '</p>' : ''}
      ${item.photo ? '<img class="certificate-preview" src="' + escapeHTML(item.photo) + '" alt="Изображение результата проекта">' : ''}
      <div class="row wrap"><button class="secondary-button" data-project-edit="${escapeHTML(item.id || "")}">Редактировать</button><button class="danger-button" data-project-delete="${escapeHTML(item.id || "")}">Удалить</button></div>
    </article>`).join("") : `<p class="empty-state">Проектов пока нет. Добавь первый проект, исследование или практическую работу.</p>`;
}

function drawAchievements() {
  const list = document.getElementById("achievement-list");
  if (!list) return;
  list.innerHTML = data.achievements.length ? data.achievements.map(item => {
    const x = getAchievementDetails(item);
    return `<article class="content-card">
      <h3>${escapeHTML(x.title)}</h3>
      <p>${escapeHTML([x.subject,x.grade,x.stage,x.result,x.year].filter(Boolean).join(" · "))}</p>
      ${item.photo ? `<img class="certificate-preview" src="${escapeHTML(item.photo)}" alt="Фото грамоты">` : '<p class="muted small">Фото грамоты не приложено.</p>'}
      <div class="row wrap"><button class="secondary-button" data-achievement-edit="${escapeHTML(item.id || "")}">Редактировать</button><button class="danger-button" data-achievement-delete="${escapeHTML(item.id || "")}">Удалить</button></div>
    </article>`;
  }).join("") : `<p class="empty-state">Достижений пока нет.</p>`;
}

function drawCourses() {
  const list = document.getElementById("course-list");
  if (!list) return;
  list.innerHTML = data.courses.length ? data.courses.map(item => `
    <article class="content-card">
      <h3>${escapeHTML(item.title || "Курс или программа")}</h3>
      <p>${escapeHTML([item.organization, item.date].filter(Boolean).join(" · ") || "Дополнительные сведения не указаны.")}</p>
      ${item.photo ? '<img class="certificate-preview" src="' + escapeHTML(item.photo) + '" alt="Фото сертификата">' : ''}
      <div class="row wrap"><button class="secondary-button" data-course-edit="${escapeHTML(item.id || "")}">Редактировать</button><button class="danger-button" data-course-delete="${escapeHTML(item.id || "")}">Удалить</button></div>
    </article>`).join("") : `<p class="empty-state">Курсы и сертификаты пока не добавлены.</p>`;
}

function renderOpportunities() {
  const key = "navigator_opportunities_v1";
  let items = readStorage(key, []);
  if (!Array.isArray(items)) items = [];
  const categories = ["Олимпиада", "Конкурс", "Хакатон", "Мероприятие", "Летняя программа"];
  app.innerHTML = `<section class="page">${pageHeader("opportunities")}
    <div class="notice">Это личный каталог возможностей. Непроверенные события не показываются как актуальные: добавляй запись после проверки организатора, дат, дедлайна и правил на официальном сайте.</div>
    <div class="form-card"><h2>Добавить возможность</h2>
      <div class="form-group"><label for="opp-title">Название</label><input id="opp-title" maxlength="140"></div>
      <div class="form-group"><label for="opp-category">Категория</label><select id="opp-category">${categories.map(x => `<option>${x}</option>`).join("")}</select></div>
      <div class="form-group"><label for="opp-organizer">Организатор</label><input id="opp-organizer" maxlength="140"></div>
      <div class="form-group"><label for="opp-direction">Направление</label><input id="opp-direction" maxlength="100" placeholder="Инженерия, IT, наука..."></div>
      <div class="form-group"><label for="opp-age">Возраст или класс</label><input id="opp-age" maxlength="80"></div>
      <div class="form-group"><label for="opp-dates">Даты проведения</label><input id="opp-dates" maxlength="100"></div>
      <div class="form-group"><label for="opp-deadline">Дедлайн регистрации</label><input id="opp-deadline" maxlength="100"></div>
      <div class="form-group"><label for="opp-format">Формат и стоимость</label><input id="opp-format" maxlength="120" placeholder="Онлайн / очно, бесплатно / платно"></div>
      <div class="form-group"><label for="opp-source">Официальная страница</label><input id="opp-source" type="url" maxlength="500" placeholder="https://..."></div>
      <button class="primary-button" id="opp-add">Добавить в каталог</button></div>
    <div class="form-card"><h2>Каталог</h2><input class="search-input" id="opp-search" placeholder="Поиск по названию, организатору или направлению"><div id="opportunity-list"></div></div>
  </section>`;
  const draw = () => {
    const list = document.getElementById("opportunity-list"); if (!list) return;
    const q = (document.getElementById("opp-search")?.value || "").toLowerCase();
    const filtered = items.filter(x => `${x.title} ${x.organizer} ${x.direction} ${x.category}`.toLowerCase().includes(q));
    list.innerHTML = filtered.length ? filtered.map(item => {
      const index = items.findIndex(x => x.id === item.id);
      return `<article class="content-card"><div class="list-row"><h3>${escapeHTML(item.title)}</h3><span class="tag">${escapeHTML(item.category)}</span></div>
        <p><strong>Организатор:</strong> ${escapeHTML(item.organizer)}</p>
        <p><strong>Направление:</strong> ${escapeHTML(item.direction || "Не указано")} · <strong>Возраст:</strong> ${escapeHTML(item.age || "Не указано")}</p>
        <p><strong>Даты:</strong> ${escapeHTML(item.dates || "Не указаны")} · <strong>Дедлайн:</strong> ${escapeHTML(item.deadline || "Не указан")}</p>
        <p><strong>Формат/стоимость:</strong> ${escapeHTML(item.format || "Не указаны")}</p>
        <p class="small muted">Добавлено: ${escapeHTML(new Date(item.addedAt).toLocaleDateString("ru-RU"))}. Актуальность перепроверь у организатора.</p>
        <a href="${escapeHTML(item.source)}" target="_blank" rel="noopener noreferrer">Официальная страница</a><button class="danger-button" data-opp-delete="${index}">Удалить</button></article>`;
    }).join("") : '<p class="empty-state">Записей нет. Добавь событие после проверки официальных условий.</p>';
  };
  document.getElementById("opp-add").addEventListener("click", () => {
    const get = id => document.getElementById(id).value.trim();
    const title = get("opp-title"), organizer = get("opp-organizer"), source = get("opp-source");
    let parsed; try { parsed = new URL(source); } catch { return showNotice("Добавь ссылку на официальную страницу."); }
    if (!title || !organizer || !["http:", "https:"].includes(parsed.protocol)) return showNotice("Нужны название, организатор и официальная ссылка.");
    items.push({ id: createId(), title, category: get("opp-category"), organizer, direction: get("opp-direction"), age: get("opp-age"), dates: get("opp-dates"), deadline: get("opp-deadline"), format: get("opp-format"), source, addedAt: new Date().toISOString() });
    try { localStorage.setItem(key, JSON.stringify(items)); } catch { items.pop(); return showNotice("Не удалось сохранить запись. Проверь свободное место в браузере."); }
    ["opp-title","opp-organizer","opp-direction","opp-age","opp-dates","opp-deadline","opp-format","opp-source"].forEach(id => document.getElementById(id).value = "");
    draw();
    showNotice("Возможность добавлена в каталог.");
  });
  document.getElementById("opp-search").addEventListener("input", draw); draw();
}


const admissionRegionalStats = [
  { year: 2021, budgetAverage: 80.7, paidAverage: 69.6, budgetEnrolled: 57295, paidEnrolled: 52893 },
  { year: 2022, budgetAverage: 80.2, paidAverage: 69.5, budgetEnrolled: 56929, paidEnrolled: 55094 },
  { year: 2023, budgetAverage: 79.5, paidAverage: 69.1, budgetEnrolled: 60480, paidEnrolled: 55425 },
  { year: 2024, budgetAverage: 80.8, paidAverage: 69.0, budgetEnrolled: 60674, paidEnrolled: 60380 },
  { year: 2025, budgetAverage: 80.9, paidAverage: 66.9, budgetEnrolled: 60979, paidEnrolled: 69307 }
];

const admissionUniversityAverages = [
  { name: "Московский физико-технический институт (МФТИ)", values: [97.1, 97.1, 96.9, 98.1, 97.6] },
  { name: "МГТУ им. Н. Э. Баумана", values: [82.7, 81.0, 80.3, 84.4, 84.1] },
  { name: "МГУ им. М. В. Ломоносова", values: [90.2, 88.9, 87.9, 89.4, 88.6] },
  { name: "Московский авиационный институт (МАИ)", values: [78.5, 77.2, 76.7, 79.9, 79.8] }
];

const admissionYearSources = [
  "https://ege.hse.ru/rating/2021/87872953/all/?ptype=0&rlist=&vuz-abiturients-budget-order=ge&vuz-abiturients-budget-val=300",
  "https://ege.hse.ru/rating/2022/91645021/all/",
  "https://ege.hse.ru/rating/2023/95405408/all/?ptype=0&rlist=&vuz-abiturients-budget-order=ge&vuz-abiturients-budget-val=100",
  "https://ege.hse.ru/rating/2024/98607722/all/",
  "https://ege.hse.ru/rating/2025/102338975/all/"
];
const admissionInstitutionCatalog = [
  { id: "mipt", name: "Московский физико-технический институт (МФТИ)", city: "Долгопрудный", budgetAverage: 97.6, paidAverage: 90.9, budgetEnrolled: 1092, paidEnrolled: 143 },
  { id: "bmstu", name: "МГТУ им. Н. Э. Баумана", city: "Москва", budgetAverage: 84.1, paidAverage: 73.1, budgetEnrolled: 3846, paidEnrolled: 1815 },
  { id: "msu", name: "МГУ им. М. В. Ломоносова", city: "Москва", budgetAverage: 88.6, paidAverage: 75.5, budgetEnrolled: 4019, paidEnrolled: 2635 },
  { id: "mai", name: "Московский авиационный институт (МАИ)", city: "Москва", budgetAverage: 79.8, paidAverage: 66.1, budgetEnrolled: 2416, paidEnrolled: 951 },
  { id: "dubna", name: "Государственный университет «Дубна»", city: "Дубна", budgetAverage: 71.7, paidAverage: 62.5, budgetEnrolled: 305, paidEnrolled: 146 },
  { id: "prosv", name: "Государственный университет просвещения", city: "Мытищи", budgetAverage: 69.2, paidAverage: 60.0, budgetEnrolled: 543, paidEnrolled: 424 },
  { id: "mgpu", name: "Московский городской педагогический университет", city: "Москва", budgetAverage: 81.7, paidAverage: 67.6, budgetEnrolled: 1160, paidEnrolled: 699 },
  { id: "mtuci", name: "Московский технический университет связи и информатики", city: "Москва", budgetAverage: 78.7, paidAverage: 56.4, budgetEnrolled: 886, paidEnrolled: 1508 },
  { id: "miet", name: "НИУ «МИЭТ»", city: "Зеленоград", budgetAverage: 79.4, paidAverage: 61.1, budgetEnrolled: 922, paidEnrolled: 385 },
  { id: "mpei", name: "НИУ «МЭИ»", city: "Москва", budgetAverage: 77.4, paidAverage: 62.3, budgetEnrolled: 2141, paidEnrolled: 842 },
  { id: "mis is", name: "НИТУ «МИСИС»", city: "Москва", budgetAverage: 88.5, paidAverage: 77.2, budgetEnrolled: 765, paidEnrolled: 718 },
  { id: "mgsu", name: "НИУ МГСУ", city: "Москва", budgetAverage: 76.4, paidAverage: 60.0, budgetEnrolled: 2033, paidEnrolled: 1208 },
  { id: "moscowpoly", name: "Московский политехнический университет", city: "Москва", budgetAverage: 78.1, paidAverage: 65.6, budgetEnrolled: 2360, paidEnrolled: 1076 },
  { id: "stankin", name: "МГТУ «СТАНКИН»", city: "Москва", budgetAverage: 74.7, paidAverage: 60.8, budgetEnrolled: 1050, paidEnrolled: 101 },
  { id: "mirea", name: "МИРЭА — Российский технологический университет", city: "Москва", budgetAverage: 79.6, paidAverage: 62.9, budgetEnrolled: 3221, paidEnrolled: 5030 },
  { id: "madi", name: "МАДИ", city: "Москва", budgetAverage: 66.2, paidAverage: 54.2, budgetEnrolled: 1010, paidEnrolled: 77 },
  { id: "rudn", name: "Российский университет дружбы народов (РУДН)", city: "Москва", budgetAverage: 86.9, paidAverage: 64.1, budgetEnrolled: 1541, paidEnrolled: 4722 },
  { id: "gubkin", name: "РГУ нефти и газа им. И. М. Губкина", city: "Москва", budgetAverage: 79.6, paidAverage: 64.3, budgetEnrolled: 1342, paidEnrolled: 707 },
  { id: "miit", name: "Российский университет транспорта (МИИТ)", city: "Москва", budgetAverage: 67.0, paidAverage: 58.0, budgetEnrolled: 2213, paidEnrolled: 1921 },
  { id: "gum", name: "Государственный университет управления", city: "Москва", budgetAverage: 81.6, paidAverage: 63.2, budgetEnrolled: 163, paidEnrolled: 1350 },
  { id: "vladimir", name: "Владимирский государственный университет", city: "Владимир", budgetAverage: 63.4, paidAverage: 55.7, budgetEnrolled: 1351, paidEnrolled: 482 },
  { id: "voronezh", name: "Воронежский государственный университет", city: "Воронеж", budgetAverage: 70.4, paidAverage: 61.1, budgetEnrolled: 1583, paidEnrolled: 1890 },
  { id: "kfu", name: "Казанский (Приволжский) федеральный университет", city: "Казань", budgetAverage: 76.5, paidAverage: 65.8, budgetEnrolled: 3353, paidEnrolled: 2159 },
  { id: "bfu", name: "Балтийский федеральный университет им. И. Канта", city: "Калининград", budgetAverage: 74.8, paidAverage: 68.5, budgetEnrolled: 1593, paidEnrolled: 616 },
  { id: "dgtu", name: "Донской государственный технический университет", city: "Ростов-на-Дону", budgetAverage: 66.5, paidAverage: 58.1, budgetEnrolled: 2908, paidEnrolled: 2643 },
  { id: "dvfu", name: "Дальневосточный федеральный университет", city: "Владивосток", budgetAverage: 71.5, paidAverage: 63.5, budgetEnrolled: 2914, paidEnrolled: 562 }
];

const admissionOlympiadStats = [
  { year: 2021, bvi: 7040, budget: 345855, share: 2.0 },
  { year: 2022, bvi: 7456, budget: 348604, share: 2.1 },
  { year: 2023, bvi: 7440, budget: 356664, share: 2.1 },
  { year: 2024, bvi: 8411, budget: 358853, share: 2.3 },
  { year: 2025, bvi: 9203, budget: 357520, share: 2.6 }
];

function renderAdmission() {
  const key = "navigator_universities_v1";
  let universities = readStorage(key, []);
  if (!Array.isArray(universities)) universities = [];
  const hadLegacyNames = universities.some(item => typeof item === "string");
  universities = universities.map(item => typeof item === "string"
    ? { id: createId(), name: item, city: "", country: "", direction: "", level: "Не указан", exams: "", deadline: "", source: "", status: "Интересует" }
    : item);
  if (hadLegacyNames) {
    try { localStorage.setItem(key, JSON.stringify(universities)); }
    catch { /* Старые записи остаются доступными в памяти текущего сеанса. */ }
  }

  const years = [2021, 2022, 2023, 2024, 2025];
  const regionalRows = admissionRegionalStats.map(row =>
    '<tr><td>' + row.year + '</td><td>' + row.budgetAverage.toFixed(1).replace(".", ",") + '</td><td>' +
    row.paidAverage.toFixed(1).replace(".", ",") + '</td><td>' +
    row.budgetEnrolled.toLocaleString("ru-RU") + '</td><td>' +
    row.paidEnrolled.toLocaleString("ru-RU") + '</td></tr>'
  ).join("");
  const universityRows = admissionUniversityAverages.map(item =>
    '<tr><th scope="row">' + escapeHTML(item.name) + '</th>' +
    item.values.map(value => '<td>' + value.toFixed(1).replace(".", ",") + '</td>').join("") +
    '</tr>'
  ).join("");

  app.innerHTML =
    '<section class="page admission-page">' + pageHeader("admission") +
    '<div class="notice admission-intro"><strong>Поступление без догадок.</strong><p>Здесь собрана статистика приёма за 2021–2025 годы и инструменты для сравнения учебных заведений. Средний балл зачисленных — не то же самое, что проходной балл последнего абитуриента.</p></div>' +

    '<section class="admission-section" aria-labelledby="admission-stats-title">' +
      '<div class="admission-section-heading"><div><p class="eyebrow">СТАТИСТИКА · 2021–2025</p><h2 id="admission-stats-title">Москва и Московская область</h2></div><p>Средний балл ЕГЭ по одному предмету у зачисленных и число зачисленных на бюджетные и платные места.</p></div>' +
      '<div class="admission-table-wrap"><table class="admission-table"><thead><tr><th>Год</th><th>Средний ЕГЭ<br>бюджет</th><th>Средний ЕГЭ<br>платно</th><th>Зачислено<br>бюджет</th><th>Зачислено<br>платно</th></tr></thead><tbody>' + regionalRows + '</tbody></table></div>' +
      '<p class="admission-source-note">Источник: мониторинг качества приёма НИУ ВШЭ, таблицы 5–6. Это исследование на основе открытых сведений вузов, а не государственная статистика. Средний балл рассчитан на один предмет ЕГЭ, это не сумма баллов абитуриента и не проходной балл направления.</p>' +
      '<div class="admission-source-links"><a href="https://www.hse.ru/ege2025/" target="_blank" rel="noopener noreferrer">Методика и итоги исследования НИУ ВШЭ ↗</a><a href="https://ege.hse.ru/stata_vuz" target="_blank" rel="noopener noreferrer">Подробные таблицы по вузам за разные годы ↗</a></div>' +
    '</section>' +

    '<section class="admission-section" aria-labelledby="admission-university-title">' +
      '<div class="admission-section-heading"><div><p class="eyebrow">ПРИМЕРЫ ПО ВУЗАМ</p><h2 id="admission-university-title">Средний балл ЕГЭ на бюджет</h2></div><p>Четыре московских университета, для которых удалось сопоставить опубликованные показатели за все пять лет. Это последний полный пятилетний ряд, доступный в мониторинге на дату подготовки раздела.</p></div>' +
      '<div class="admission-table-wrap"><table class="admission-table admission-university-table"><thead><tr><th>Учебное заведение</th>' + years.map(year => '<th>' + year + '</th>').join("") + '</tr></thead><tbody>' + universityRows + '</tbody></table></div>' +
      '<p class="admission-source-note">Это средний балл ЕГЭ зачисленных на бюджетные места по методике мониторинга ВШЭ, а не проходной балл последнего зачисленного. Данные не учитывают индивидуальные достижения и внутренние испытания; методика исследования описана на сайте ВШЭ.</p>' +
      '<div class="admission-source-links">' + admissionYearSources.map((url, index) => '<a href="' + url + '" target="_blank" rel="noopener noreferrer">Таблица ВШЭ за ' + years[index] + ' год ↗</a>').join("") + '</div>' +
    '</section>' +

    '<section class="admission-section" aria-labelledby="admission-olympiad-title">' +
      '<div class="admission-section-heading"><div><p class="eyebrow">ОЛИМПИАДЫ · БВИ</p><h2 id="admission-olympiad-title">Как олимпиадники влияют на набор</h2></div><p>Доля зачисленных без вступительных испытаний в бюджетном наборе по мониторингу НИУ ВШЭ.</p></div>' +
      '<div class="admission-table-wrap"><table class="admission-table"><thead><tr><th>Год</th><th>Зачислено БВИ</th><th>Весь бюджетный набор</th><th>Доля БВИ</th></tr></thead><tbody>' + admissionOlympiadStats.map(row => '<tr><td>' + row.year + '</td><td>' + row.bvi.toLocaleString("ru-RU") + '</td><td>' + row.budget.toLocaleString("ru-RU") + '</td><td><strong>' + row.share.toFixed(1).replace(".", ",") + '%</strong></td></tr>').join("") + '</tbody></table></div>' +
      '<p class="admission-source-note">Это доля БВИ в выборке мониторинга ВШЭ, а не доля олимпиадников среди всех подавших заявления и не вероятность поступления конкретного абитуриента. В 2025 году в этой выборке БВИ составили 9 203 человека из 357 520 зачисленных на бюджет — около 2,6%. Показатель не означает, что в каждом вузе или на каждой программе доля такая же.</p>' +
      '<p class="admission-source-note">Победители и призёры могут получить БВИ или 100 баллов по профильному ЕГЭ — это зависит от олимпиады, профиля программы и правил конкретного вуза. Поэтому сравнить «500 баллов ЕГЭ» с «олимпиадником» одним общим процентом нельзя. Для точного разбора нужны конкретный вуз, направление, олимпиада, льгота и число мест.</p>' +
      '<div class="admission-source-links"><a href="https://www.hse.ru/ege2025/" target="_blank" rel="noopener noreferrer">Отчёт ВШЭ: таблица 4, динамика БВИ ↗</a><a href="https://base.garant.ru/411022200/53f89421bbdaf741eb2d1ecc4ddb4c33/" target="_blank" rel="noopener noreferrer">Порядок приёма: как вузы устанавливают олимпиадные льготы ↗</a></div>' +
    '</section>' +

    '<section class="admission-section admission-calculator" aria-labelledby="admission-calc-title">' +
      '<div class="admission-section-heading"><div><p class="eyebrow">РАСЧЁТ</p><h2 id="admission-calc-title">Калькулятор баллов</h2></div><p>Введи все результаты ЕГЭ, требуемые выбранной программой, и баллы за индивидуальные достижения, если вуз их начисляет.</p></div>' +
      '<div class="admission-calc-grid"><div class="form-card">' +
        '<div class="admission-input-grid">' +
          '<div class="form-group"><label for="admission-ege-1">ЕГЭ · предмет 1</label><input id="admission-ege-1" type="number" min="0" max="100" step="1" inputmode="numeric" placeholder="0–100"></div>' +
          '<div class="form-group"><label for="admission-ege-2">ЕГЭ · предмет 2</label><input id="admission-ege-2" type="number" min="0" max="100" step="1" inputmode="numeric" placeholder="0–100"></div>' +
          '<div class="form-group"><label for="admission-ege-3">ЕГЭ · предмет 3</label><input id="admission-ege-3" type="number" min="0" max="100" step="1" inputmode="numeric" placeholder="0–100"></div>' +
          '<div class="form-group"><label for="admission-ege-4">ЕГЭ · предмет 4 (если нужен)</label><input id="admission-ege-4" type="number" min="0" max="100" step="1" inputmode="numeric" placeholder="0–100"></div>' +
        '</div>' +
        '<div class="form-group"><label for="admission-achievements">Индивидуальные достижения</label><input id="admission-achievements" type="number" min="0" max="10" step="1" value="0" inputmode="numeric"><small>Укажи баллы, которые конкретный вуз действительно начисляет за твои достижения. Максимум и правила зависят от вуза.</small></div>' +
        '<div class="form-group admission-target-field"><label for="admission-target">Выбери вуз для базового сравнения</label><select id="admission-target"><option value="">Выбери вуз или свою программу</option></select><small>Покажем средний балл зачисленных и разницу с твоим результатом. Процент вероятности не рассчитывается: средний балл вуза не равен проходному баллу программы.</small></div>' +
        '<button class="primary-button" id="admission-calculate" type="button">Посчитать сумму</button>' +
        '<div class="admission-calc-result" id="admission-calc-result" aria-live="polite">Введи баллы по предметам и нажми «Посчитать сумму».</div>' +
      '</div><aside class="admission-calc-aside"><h3>Как читать результат</h3><p>Сумма баллов — это сумма введённых экзаменов и подтверждённых индивидуальных достижений. Состав экзаменов и правила начисления дополнительных баллов проверяй для конкретной программы.</p><p>Сравнение с прошлым проходным баллом показывает только разницу с результатом прошлой кампании. Это не вероятность поступления.</p></aside></div>' +
    '</section>' +

    '<section class="admission-section" aria-labelledby="admission-add-title">' +
      '<div class="admission-section-heading"><div><p class="eyebrow">МОЙ СПИСОК</p><h2 id="admission-add-title">Добавить вуз или колледж</h2></div><p>Сохраняй данные конкретной программы, чтобы сравнивать варианты в одном месте.</p></div>' +
      '<div class="form-card admission-add-form">' +
        '<div class="admission-input-grid">' +
          '<div class="form-group"><label for="admission-name">Учебное заведение</label><input id="admission-name" maxlength="160" placeholder="Например, МГТУ им. Н. Э. Баумана"></div>' +
          '<div class="form-group"><label for="admission-city">Город</label><input id="admission-city" maxlength="100" placeholder="Москва, Долгопрудный, Королёв..."></div>' +
          '<div class="form-group"><label for="admission-level">Тип учебного заведения</label><select id="admission-level"><option value="Вуз">Вуз</option><option value="Колледж / техникум">Колледж / техникум</option></select></div>' +
          '<div class="form-group"><label for="admission-program">Направление или специальность</label><input id="admission-program" maxlength="160" placeholder="Название программы"></div>' +
          '<div class="form-group"><label for="admission-form">Основа обучения</label><select id="admission-form"><option>Бюджет</option><option>Платное</option><option>Целевая квота</option></select></div>' +
          '<div class="form-group"><label for="admission-year">Год приёмной кампании</label><select id="admission-year">' + years.map(year => '<option value="' + year + '">' + year + '</option>').join("") + '</select></div>' +
          '<div class="form-group admission-score-field" hidden><label id="admission-score-label" for="admission-score">Средний балл аттестата последнего зачисленного (если опубликован)</label><input id="admission-score" type="number" min="0" max="5" step="0.01" inputmode="decimal" placeholder="Только для колледжей"><small id="admission-score-help">Для колледжей указывай средний балл аттестата, только если он опубликован для этой специальности и года.</small></div>' +
          '<div class="admission-cutoffs" id="admission-cutoffs">' +
            '<div class="form-group"><label for="admission-budget-cutoff">Проходной балл на бюджет</label><input id="admission-budget-cutoff" type="number" min="0" max="410" step="0.1" inputmode="decimal" placeholder="Из официального списка"><small>Сумма баллов последнего зачисленного на бюджет.</small></div>' +
            '<div class="form-group"><label for="admission-paid-cutoff">Проходной балл на платное</label><input id="admission-paid-cutoff" type="number" min="0" max="410" step="0.1" inputmode="decimal" placeholder="Из официального списка"><small>Сумма баллов последнего зачисленного на платное.</small></div>' +
          '</div>' +
          '<div class="form-group"><label for="admission-places">Количество мест (если опубликовано)</label><input id="admission-places" type="number" min="0" max="100000" step="1" inputmode="numeric" placeholder="Необязательно"></div>' +
          '<div class="form-group"><label for="admission-tuition">Стоимость за год, ₽ (если опубликована)</label><input id="admission-tuition" type="number" min="0" max="10000000" step="1000" inputmode="numeric" placeholder="Необязательно"></div>' +
          '<div class="form-group"><label for="admission-checked">Дата проверки источника</label><input id="admission-checked" type="date" value="' + new Date().toISOString().slice(0,10) + '"></div>' +
        '</div>' +
        '<div class="form-group"><label for="admission-source">Ссылка на официальную страницу / документ</label><input id="admission-source" type="url" maxlength="500" placeholder="https://..." required><small>Подойдёт страница приёмной комиссии, конкурсный список, приказ о зачислении или официальный архив. Проверь источник вручную: сайт не подтверждает подлинность ссылки автоматически.</small></div>' +
        '<button class="primary-button" id="admission-save" type="button">Сохранить запись</button>' +
      '</div>' +
      '<div class="admission-comparison" id="admission-comparison"></div>' +
      '<div class="admission-records" id="admission-records"></div>' +
    '</section>' +
    '<p class="admission-disclaimer">Данные мониторинга ВШЭ и записи пользователя имеют разное назначение. Для решения о поступлении всегда сверяй требования, экзамены, квоты и актуальные конкурсные списки на официальном сайте выбранного учебного заведения.</p>' +
    '</section>';

  const recordsRoot = document.getElementById("admission-records");
  const comparisonRoot = document.getElementById("admission-comparison");
  const targetSelect = document.getElementById("admission-target");

  function validHttpUrl(value) {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch { return false; }
  }

  function drawRecords() {
    const targetOptions = universities.filter(item =>
      item && typeof item === "object" && item.level === "Вуз" && item.source &&
      ((Number.isFinite(Number(item.budgetCutoff)) && item.budgetCutoff !== "") ||
       (Number.isFinite(Number(item.paidCutoff)) && item.paidCutoff !== "") ||
       (item.scoreKind === "ege-total" && Number.isFinite(Number(item.score)) && item.score !== ""))
    );
    targetSelect.innerHTML = '<option value="">Выбери вуз или программу</option>' +
      '<optgroup label="Вузы из мониторинга ВШЭ за 2025 год">' +
      admissionInstitutionCatalog.map(item => '<option value="catalog:' + item.id + '">' +
        escapeHTML(item.name + " · " + item.city) +
      '</option>').join("") +
      '</optgroup>' +
      (targetOptions.length ? '<optgroup label="Мои программы">' +
        targetOptions.map(item => '<option value="' + escapeHTML(item.id) + '">' +
          escapeHTML(item.name + " — " + (item.program || "программа не указана") + " · " + item.year) +
        '</option>').join("") + '</optgroup>' : '');

    const comparable = universities.filter(item => item && typeof item === "object" && item.program);
    comparisonRoot.innerHTML = comparable.length
      ? '<section class="admission-section"><div class="admission-record-heading"><h3>Сравнение сохранённых вариантов</h3><span>' + comparable.length + ' программ</span></div><div class="admission-table-wrap"><table class="admission-table"><thead><tr><th>Учебное заведение</th><th>Программа</th><th>Город</th><th>Уровень</th><th>Год</th><th>Основа</th><th>Показатель</th><th>Мест</th><th>Стоимость/год</th></tr></thead><tbody>' +
        comparable.map(item => '<tr><th scope="row">' + escapeHTML(item.name || "—") + '</th><td>' + escapeHTML(item.program || "—") + '</td><td>' + escapeHTML(item.city || "—") + '</td><td>' + escapeHTML(item.level || "—") + '</td><td>' + escapeHTML(item.year || "—") + '</td><td>' + escapeHTML(item.form || "—") + '</td><td>' + (item.score === "" || item.score === undefined ? "—" : escapeHTML(item.score)) + '</td><td>' + (item.places || "—") + '</td><td>' + (item.tuition ? Number(item.tuition).toLocaleString("ru-RU") + " ₽" : "—") + '</td></tr>').join("") +
        '</tbody></table></div><p class="admission-source-note">Сравниваются только записи, добавленные в этом браузере. Значения и ссылки нужно сверять с первоисточником.</p></section>'
      : '<p class="empty-state">Добавь несколько программ, чтобы увидеть их рядом в таблице сравнения.</p>';

    recordsRoot.innerHTML = universities.length
      ? '<div class="admission-record-heading"><h3>Сохранённые варианты</h3><span>' + universities.length + ' записей</span></div>' +
        universities.map(item => {
          if (typeof item === "string") return '<article class="content-card"><h3>' + escapeHTML(item) + '</h3><p class="muted">Старая запись. Открой её и добавь программу, год и официальный источник.</p></article>';
          const metric = item.score !== undefined && item.score !== ""
            ? (item.level === "Колледж / техникум" ? "Средний балл аттестата: " : "Показатель: ") + escapeHTML(item.score)
            : "Показатель не заполнен";
          return '<article class="content-card admission-record">' +
            '<div class="admission-record-top"><div><h3>' + escapeHTML(item.name || "Без названия") + '</h3><p>' + escapeHTML([item.city, item.program].filter(Boolean).join(" · ") || "Программа не указана") + '</p></div><span class="tag">' + escapeHTML(item.form || item.status || "Не указано") + '</span></div>' +
            '<div class="admission-record-meta"><span>' + escapeHTML(item.level || "Тип не указан") + '</span><span>Кампания: ' + escapeHTML(item.year || "год не указан") + '</span><span>' + metric + '</span>' +
            (item.level === "Вуз" ? '<span>Бюджет: ' + (item.budgetCutoff || "нет данных") + '</span><span>Платное: ' + (item.paidCutoff || "нет данных") + '</span>' : '') +
            (item.places ? '<span>Мест: ' + Number(item.places).toLocaleString("ru-RU") + '</span>' : '') +
            (item.tuition ? '<span>Стоимость: ' + Number(item.tuition).toLocaleString("ru-RU") + ' ₽/год</span>' : '') +
            '</div>' +
            (item.source && validHttpUrl(item.source) ? '<a href="' + escapeHTML(item.source) + '" target="_blank" rel="noopener noreferrer">Открыть источник ↗</a><p class="admission-source-note">Источник указан пользователем · проверено пользователем: ' + escapeHTML(item.checked || "дата не указана") + '</p>' : '<p class="status-error">Официальный источник не указан.</p>') +
            '<button class="danger-button" data-university-delete="' + escapeHTML(item.id) + '">Удалить запись</button></article>';
        }).join("")
      : '<p class="empty-state">Пока нет сохранённых вариантов. Добавь вуз или колледж, указав программу и ссылку на официальный источник.</p>';
  }

  document.getElementById("admission-level").addEventListener("change", event => {
    const isCollege = event.target.value === "Колледж / техникум";
    document.querySelector(".admission-score-field").hidden = !isCollege;
    document.getElementById("admission-cutoffs").hidden = isCollege;
    document.getElementById("admission-score").max = "5";
    document.getElementById("admission-score-label").textContent = "Средний балл аттестата последнего зачисленного (если опубликован)";
    document.getElementById("admission-score-help").textContent = "Указывай средний балл аттестата только если он действительно опубликован для этой специальности и года.";
  });

  document.getElementById("admission-save").addEventListener("click", () => {
    const get = id => document.getElementById(id).value.trim();
    const name = get("admission-name");
    const source = get("admission-source");
    const level = get("admission-level");
    const scoreText = get("admission-score");
    if (!name) return showNotice("Укажи название учебного заведения.", "error");
    if (!get("admission-program")) return showNotice("Укажи конкретное направление или специальность.", "error");
    if (!source || !validHttpUrl(source)) return showNotice("Добавь корректную ссылку на официальный источник.", "error");
    const budgetText = get("admission-budget-cutoff");
    const paidText = get("admission-paid-cutoff");
    if (level === "Вуз" && budgetText === "" && paidText === "") return showNotice("Добавь проходной балл на бюджет или платное обучение по официальным данным.", "error");
    if (level === "Колледж / техникум" && scoreText !== "") {
      const score = Number(scoreText);
      if (!Number.isFinite(score) || score < 0 || score > 5) return showNotice("Средний балл аттестата должен быть от 0 до 5.", "error");
    }
    for (const [label, raw] of [["Бюджет", budgetText], ["Платное", paidText]]) {
      if (raw !== "") {
        const cutoff = Number(raw);
        if (!Number.isFinite(cutoff) || cutoff <= 0 || cutoff > 410) return showNotice("Проверь проходной балл на " + label.toLowerCase() + ". Допустимое значение — от 0 до 410.", "error");
      }
    }
    const item = {
      id: createId(), name, city: get("admission-city"), program: get("admission-program"),
      level, form: get("admission-form"), year: Number(get("admission-year")),
      score: level === "Колледж / техникум" && scoreText !== "" ? Number(scoreText) : "",
      scoreKind: level === "Вуз" ? "ege-total" : "certificate-average",
      budgetCutoff: level === "Вуз" && budgetText !== "" ? Number(budgetText) : "",
      paidCutoff: level === "Вуз" && paidText !== "" ? Number(paidText) : "",
      places: get("admission-places") === "" ? "" : Number(get("admission-places")),
      tuition: get("admission-tuition") === "" ? "" : Number(get("admission-tuition")),
      source, checked: get("admission-checked"), status: "Сохранено"
    };
    universities.push(item);
    try { localStorage.setItem(key, JSON.stringify(universities)); }
    catch { universities.pop(); return showNotice("Не удалось сохранить запись. Проверь свободное место в браузере.", "error"); }
    ["admission-name","admission-city","admission-program","admission-score","admission-budget-cutoff","admission-paid-cutoff","admission-places","admission-tuition","admission-source"].forEach(id => document.getElementById(id).value = "");
    document.getElementById("admission-checked").value = new Date().toISOString().slice(0,10);
    drawRecords();
    showNotice("Запись о поступлении сохранена.");
  });

  document.getElementById("admission-calculate").addEventListener("click", () => {
    const ids = ["admission-ege-1","admission-ege-2","admission-ege-3","admission-ege-4"];
    const values = ids.map(id => document.getElementById(id).value.trim()).filter(value => value !== "").map(Number);
    const achievementsText = document.getElementById("admission-achievements").value.trim();
    const achievements = achievementsText === "" ? 0 : Number(achievementsText);
    const output = document.getElementById("admission-calc-result");
    if (values.length < 3) { output.textContent = "Для базового сравнения введи результаты минимум трёх предметов ЕГЭ."; return; }
    if (values.some(value => !Number.isFinite(value) || value < 0 || value > 100)) { output.textContent = "Каждый результат ЕГЭ должен быть от 0 до 100."; return; }
    if (!Number.isFinite(achievements) || achievements < 0 || achievements > 10) { output.textContent = "Проверь баллы за индивидуальные достижения. В этом калькуляторе допустимо от 0 до 10."; return; }
    const examTotal = values.reduce((sum, value) => sum + value, 0);
    const total = examTotal + achievements;
    const average = examTotal / values.length;
    const targetId = targetSelect.value;
    const target = universities.find(item => item && item.id === targetId);
    const catalogId = targetId.startsWith("catalog:") ? targetId.slice("catalog:".length) : "";
    const catalogTarget = admissionInstitutionCatalog.find(item => item.id === catalogId);
    let result = '<strong>Сумма: ' + total.toLocaleString("ru-RU") + ' баллов</strong><p>ЕГЭ: ' + examTotal.toLocaleString("ru-RU") + ' · индивидуальные достижения: ' + achievements.toLocaleString("ru-RU") + '.</p>';

    const formatAverage = (label, benchmark, enrolled) => {
      if (!Number.isFinite(Number(benchmark)) || Number(benchmark) <= 0) {
        return '<div class="admission-match-row"><div class="admission-match-heading"><strong>' + label + '</strong><span>Нет опубликованного показателя</span></div></div>';
      }
      const reference = Number(benchmark);
      const difference = average - reference;
      return '<div class="admission-match-row"><div class="admission-match-heading"><strong>' + label + '</strong><strong>Средний балл: ' + reference.toFixed(1).replace(".", ",") + '</strong></div>' +
        '<p>Твой средний балл: ' + average.toFixed(1).replace(".", ",") + ' · ' +
        (difference >= 0 ? 'выше среднего на ' : 'ниже среднего на ') + Math.abs(difference).toFixed(1).replace(".", ",") + ' балла за предмет.' +
        (enrolled ? ' В мониторинге зачислено: ' + Number(enrolled).toLocaleString("ru-RU") + ' человек.' : '') + '</p></div>';
    };

    if (catalogTarget) {
      result += '<div class="admission-target-result"><h3>' + escapeHTML(catalogTarget.name) + '</h3><p>' + escapeHTML(catalogTarget.city) + ' · ориентиры по итогам приёма 2025 года</p>' +
        formatAverage("Бюджет · средний балл ЕГЭ зачисленных", catalogTarget.budgetAverage, catalogTarget.budgetEnrolled) +
        formatAverage("Платное обучение · средний балл ЕГЭ зачисленных", catalogTarget.paidAverage, catalogTarget.paidEnrolled) +
        '<p class="admission-source-note">Это сравнение твоего среднего балла ЕГЭ со средним баллом зачисленных в вуз в целом по всем направлениям. Индивидуальные достижения не учитываются. Здесь намеренно нет процента: по среднему баллу вуза нельзя достоверно вычислить вероятность поступления на конкретную программу.</p>' +
        '<a href="https://ege.hse.ru/rating/2025/102338975/all/" target="_blank" rel="noopener noreferrer">Источник: мониторинг качества приёма НИУ ВШЭ за 2025 год ↗</a>' +
        '<p><a href="#admission-add-title">Хочешь точнее? Добавь направление в «Мой список» и сравни сумму с проходными баллами отдельно на бюджет и платное обучение ↓</a></p></div>';
    } else if (target) {
      const formatCutoff = (label, cutoff) => {
        if (!Number.isFinite(Number(cutoff)) || cutoff === "" || Number(cutoff) <= 0) {
          return '<div class="admission-match-row"><div class="admission-match-heading"><strong>' + label + '</strong><span>Нет подтверждённого ориентира</span></div></div>';
        }
        const required = Number(cutoff);
        const difference = total - required;
        return '<div class="admission-match-row"><div class="admission-match-heading"><strong>' + label + '</strong><strong>Проходной балл: ' + required.toLocaleString("ru-RU") + '</strong></div>' +
          '<p>' + (difference >= 0 ? 'Текущий результат выше прошлогоднего ориентира на ' + difference.toLocaleString("ru-RU") : 'До прошлогоднего ориентира не хватает ' + Math.abs(difference).toLocaleString("ru-RU")) + ' баллов. Это сравнение с прошлым набором, а не прогноз.</p></div>';
      };
      result += '<div class="admission-target-result"><h3>' + escapeHTML(target.name) + '</h3><p>' + escapeHTML(target.program || "") + ' · ' + escapeHTML(target.year || "") + '</p>' +
        formatCutoff("Соответствие проходному баллу на бюджет", target.budgetCutoff || (target.form === "Бюджет" ? target.score : "")) +
        formatCutoff("Соответствие проходному баллу на платное", target.paidCutoff || (target.form === "Платное" ? target.score : "")) +
        '<p class="admission-source-note">Здесь показана разница между твоей суммой и баллом последнего зачисленного в указанном году. Процент вероятности не рассчитывается.</p>' +
        (target.source && validHttpUrl(target.source) ? '<a href="' + escapeHTML(target.source) + '" target="_blank" rel="noopener noreferrer">Официальный источник данных ↗</a>' : '') +
        '</div>';
    } else {
      result += '<p>Выбери вуз из каталога, чтобы сразу получить базовое сравнение. Для точных проходных баллов конкретной программы используй «Мой список».</p>';
    }
    output.innerHTML = result;
  });

  drawRecords();
}


function exportData() {
  const backup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    portfolio: data,
    universities: readStorage("navigator_universities_v1", []),
    education: readStorage("navigator_education_v1", []),
    opportunities: readStorage("navigator_opportunities_v1", [])
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json"
  });

  offerBlobDownload(blob, "navigator-future-portfolio.json", "Резервная копия JSON готова. Сохрани её отдельно, чтобы не потерять данные.");
  showNotice("Резервная копия подготовлена. Сохрани файл по ссылке или через меню «Поделиться».");
}


function addSectionStepper() {
  const order = Object.keys(pages);
  const index = order.indexOf(currentPage);
  const page = app.querySelector(".page");
  if (index < 0 || !page) return;
  const previous = index > 0 ? order[index - 1] : "home";
  const next = index < order.length - 1 ? order[index + 1] : "home";
  const oldStepper = page.querySelector(".section-stepper");
  if (oldStepper) oldStepper.remove();
  page.insertAdjacentHTML("beforeend", `<nav class="section-stepper" aria-label="Переход между разделами">
    <button type="button" data-page="${previous}">← Назад</button>
    <span class="step-caption">Раздел ${index + 1} из ${order.length}<br>${escapeHTML(pages[currentPage].title)}</span>
    <button type="button" data-page="${next}">${index === order.length - 1 ? "На главную" : "Далее →"}</button>
  </nav>`);
}

function navigate(page) {
  const allowed = page === "home" || Object.hasOwn(pages, page);
  currentPage = allowed ? page : "home";

  document.querySelectorAll(".nav [data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === currentPage);
  });

  const nav = document.getElementById("navigation");
  nav.classList.remove("open");
  document.getElementById("menu-toggle").setAttribute("aria-expanded", "false");

  switch (currentPage) {
    case "home": renderHome(); break;
    case "orientation": renderOrientation(); break;
    case "professions": renderProfessions(); break;
    case "practice": renderPractice(); break;
    case "education": renderEducation(); break;
    case "route": renderRoute(); break;
    case "portfolio": renderPortfolio(); break;
    case "opportunities": renderOpportunities(); break;
    case "admission": renderAdmission(); break;
  }

  if (currentPage !== "home") addSectionStepper();
  app.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Надёжная навигация в capture-фазе: не зависит от обработчиков вложенных элементов.
document.addEventListener("click", event => {
  const target = event.target instanceof Element ? event.target : event.target?.parentElement;
  const pageButton = target?.closest("[data-page]");
  if (!pageButton) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  try {
    navigate(pageButton.dataset.page);
  } catch (error) {
    console.error("Ошибка перехода между разделами:", error);
    const appRoot = document.getElementById("app");
    if (appRoot) {
      appRoot.innerHTML = '<section class="page"><div class="status-error"><strong>Не удалось открыть раздел.</strong><p>Обнови страницу. Если ошибка повторится, сообщи об этом разработчику.</p></div></section>';
    }
  }
}, true);

document.addEventListener("click", event => {
  const target = event.target instanceof Element ? event.target : event.target?.parentElement;
  if (!target) return;
  const pageButton = target.closest("[data-page]");

  if (pageButton) {
    event.preventDefault();
    navigate(pageButton.dataset.page);
    return;
  }

  const professionOpen = event.target.closest("[data-profession-open]");
  if (professionOpen) {
    drawProfessionDetails(Number(professionOpen.dataset.professionOpen));
    return;
  }

  const professionBack = target.closest("[data-profession-back]");
  if (professionBack) {
    drawProfessions(getProfessionMatches());
    return;
  }

  const routeCheck = event.target.closest("[data-route-check]");
  if (routeCheck) {
    const item = data.route.find(row => row.id === routeCheck.dataset.routeCheck);
    if (item) {
      const previous = item.done;
      item.done = routeCheck.checked;
      if (!saveData()) item.done = previous;
      else showNotice(routeCheck.checked ? "Шаг отмечен как выполненный." : "Шаг возвращён в план.");
    }
    drawRoute();
    return;
  }

  const routeDelete = event.target.closest("[data-route-delete]");
  if (routeDelete) {
    const previous = data.route;
    data.route = data.route.filter(row => row.id !== routeDelete.dataset.routeDelete);
    if (!saveData()) { data.route = previous; return; }
    drawRoute();
    showNotice("Шаг удалён из маршрута.");
    return;
  }

  const projectEdit = event.target.closest("[data-project-edit]");
  if (projectEdit) {
    const item = data.projects.find(x => x.id === projectEdit.dataset.projectEdit);
    if (!item) return;
    document.getElementById("project-edit-id").value = item.id;
    document.getElementById("project-title").value = item.title || "";
    document.getElementById("project-description").value = item.description || "";
    document.getElementById("project-result").value = item.result || "";
    document.getElementById("project-skills").value = item.skills || "";
    document.getElementById("project-date").value = item.date || "";
    document.getElementById("project-add").textContent = "Сохранить изменения";
    document.getElementById("project-cancel-edit").hidden = false;
    document.getElementById("project-form").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  const achievementEdit = event.target.closest("[data-achievement-edit]");
  if (achievementEdit) {
    const item = data.achievements.find(x => x.id === achievementEdit.dataset.achievementEdit);
    if (!item) return;
    document.getElementById("achievement-edit-id").value = item.id;
    document.getElementById("achievement-title").value = item.title || "";
    document.getElementById("achievement-subject").value = item.subject || "";
    document.getElementById("achievement-grade").value = item.grade || "";
    document.getElementById("achievement-stage").value = item.stage || "";
    document.getElementById("achievement-result").value = item.result || "";
    document.getElementById("achievement-year").value = item.year || "";
    document.getElementById("achievement-add").textContent = "Сохранить изменения";
    document.getElementById("achievement-cancel-edit").hidden = false;
    document.getElementById("achievement-form").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  const courseEdit = event.target.closest("[data-course-edit]");
  if (courseEdit) {
    const item = data.courses.find(x => x.id === courseEdit.dataset.courseEdit);
    if (!item) return;
    document.getElementById("course-edit-id").value = item.id;
    document.getElementById("course-title").value = item.title || "";
    document.getElementById("course-organization").value = item.organization || "";
    document.getElementById("course-date").value = item.date || "";
    document.getElementById("course-add").textContent = "Сохранить изменения";
    document.getElementById("course-cancel-edit").hidden = false;
    document.getElementById("course-form").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  const courseDelete = event.target.closest("[data-course-delete]");
  if (courseDelete) {
    const previous = data.courses.slice();
    data.courses = data.courses.filter(x => x.id !== courseDelete.dataset.courseDelete);
    if (!saveData()) { data.courses = previous; return; }
    drawCourses();
    showNotice("Курс или сертификат удалён.");
    return;
  }

  const projectDelete = event.target.closest("[data-project-delete]");
  if (projectDelete) {
    const previous = data.projects;
    data.projects = data.projects.filter(row => row.id !== projectDelete.dataset.projectDelete);
    if (!saveData()) { data.projects = previous; return; }
    drawProjects();
    showNotice("Проект удалён.");
    return;
  }

  const achievementDelete = event.target.closest("[data-achievement-delete]");
  if (achievementDelete) {
    const previous = data.achievements;
    data.achievements = data.achievements.filter(row => row.id !== achievementDelete.dataset.achievementDelete);
    if (!saveData()) { data.achievements = previous; return; }
    drawAchievements();
    showNotice("Достижение удалено.");
    return;
  }

  const addRoute = event.target.closest("[data-add-route]");
  if (addRoute) {
    data.route.push({
      id: createId(),
      title: `Практика: ${addRoute.dataset.addRoute}`,
      done: false
    });
    if (!saveData()) { data.route.pop(); return; }
    showNotice("Знакомство с профессией добавлено в твой маршрут.");
    return;
  }

  const universityDelete = event.target.closest("[data-university-delete]");
  if (universityDelete) {
    const key = "navigator_universities_v1"; let universities = readStorage(key, []);
    if (!Array.isArray(universities)) universities = [];
    universities = universities.filter(item => (typeof item === "string" ? item : item.id) !== universityDelete.dataset.universityDelete);
    try { localStorage.setItem(key, JSON.stringify(universities)); } catch { showNotice("Не удалось обновить список."); return; }
    renderAdmission(); showNotice("Учебное заведение удалено из списка."); return;
  }
  const educationDelete = event.target.closest("[data-edu-delete]");
  if (educationDelete) {
    const key = "navigator_education_v1";
    const items = readStorage(key, []);
    const index = Number(educationDelete.dataset.eduDelete);
    if (!Array.isArray(items)) {
      showNotice("Не удалось прочитать список курсов. Данные не изменены.", "error");
      return;
    }
    if (!Number.isInteger(index) || index < 0 || index >= items.length) return;
    items.splice(index, 1);
    try {
      localStorage.setItem(key, JSON.stringify(items));
    } catch {
      return showNotice("Не удалось обновить список.", "error");
    }
    renderEducation();
    showNotice("Курс удалён из списка.");
    return;
  }
  const opportunityDelete = event.target.closest("[data-opp-delete]");
  if (opportunityDelete) {
    const key = "navigator_opportunities_v1";
    const items = readStorage(key, []);
    const index = Number(opportunityDelete.dataset.oppDelete);
    if (!Array.isArray(items)) {
      showNotice("Не удалось прочитать каталог возможностей. Данные не изменены.", "error");
      return;
    }
    if (!Number.isInteger(index) || index < 0 || index >= items.length) return;
    items.splice(index, 1);
    try {
      localStorage.setItem(key, JSON.stringify(items));
    } catch {
      return showNotice("Не удалось обновить каталог.", "error");
    }
    renderOpportunities();
    showNotice("Возможность удалена из каталога.");
  }
});

document.addEventListener("click", event => {
  if (event.target.id === "restart-quiz") {
    quizAnswers = {};
    data.testResult = null;
    saveData();
    renderOrientation();
    showNotice("Можно пройти диагностику заново.");
  }
});

document.getElementById("menu-toggle").addEventListener("click", () => {
  const nav = document.getElementById("navigation");
  const isOpen = nav.classList.toggle("open");
  document.getElementById("menu-toggle").setAttribute("aria-expanded", String(isOpen));
});

const navigation = document.getElementById("navigation");
const menuToggle = document.getElementById("menu-toggle");
function closeNavigation() {
  navigation.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
}
navigation.addEventListener("click", event => {
  if (event.target.closest("[data-page]")) closeNavigation();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeNavigation();
});
const desktopLayout = window.matchMedia("(min-width: 1200px)");
if (desktopLayout.addEventListener) desktopLayout.addEventListener("change", event => {
  if (event.matches) closeNavigation();
});


renderHome();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(error => {
      console.error("Service Worker registration failed:", error);
    });
  });
}

const installBanner = document.getElementById("install-banner");
const installButton = document.getElementById("install-button");
let installPrompt = null;

const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isAndroidDevice = /Android/i.test(navigator.userAgent);
const isStandalone = window.matchMedia("(display-mode: standalone)").matches ||
  navigator.standalone === true;

function showInstallGuide() {
  if (!isStandalone && (isIOSDevice || isAndroidDevice)) {
    installBanner.hidden = false;
  }
}

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
  installBanner.hidden = false;
});

window.addEventListener("appinstalled", () => {
  installPrompt = null;
  installBanner.hidden = true;
});

installButton.addEventListener("click", async () => {
  if (!installPrompt) return;

  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installButton.hidden = true;
  installBanner.hidden = true;
});

document.getElementById("install-close").addEventListener("click", () => {
  installBanner.hidden = true;
});

showInstallGuide();
