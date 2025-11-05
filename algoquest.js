/* algoquest.js
   Vanilla JS for AlgoQuest (login, stage map, quiz, storage, i18n, confetti, sounds)
   Author: ChatGPT (Sibin's buddy)
*/

(function() {
    // ---------- CONFIG ----------
    const TOTAL_STAGES = 10;
    const QUESTIONS_PER_STAGE = 20;
    const SAVE_KEY = "algoquest_user_v1"; // localStorage key
    const DEFAULT_LANG = "en"; // 'en' or 'ta'
    const COMBO_ENABLED = true;
    const COMBO_BONUS = [0, 0, 5, 5, 10]; // bonus points for combos: index = streak length (capped)

    // ---------- DOM ----------
    const loginSection = document.getElementById("loginSection");
    const stageMapSection = document.getElementById("stageMapSection");
    const quizSection = document.getElementById("quizSection");
    const resultsSection = document.getElementById("resultsSection");

    const usernameInput = document.getElementById("usernameInput");
    const loginBtn = document.getElementById("loginBtn");
    const logoutBtn = document.getElementById("logoutBtn");

    const usernameDisplay = document.getElementById("usernameDisplay");
    const totalScoreDisplay = document.getElementById("totalScore");
    const stageMapContainer = document.getElementById("stageMap");

    const stageTitle = document.getElementById("stageTitle");
    const questionNumberDisplay = document.getElementById("questionNumber");
    const progressBar = document.getElementById("progressBar");
    const quizScoreDisplay = document.getElementById("quizScore");
    const comboDisplay = document.getElementById("comboDisplay");
    const questionText = document.getElementById("questionText");
    const optionsContainer = document.getElementById("optionsContainer");
    const feedbackEl = document.getElementById("feedback");
    const nextBtn = document.getElementById("nextBtn");
    const backToMapBtn = document.getElementById("backToMapBtn");

    const finalScoreEl = document.getElementById("finalScore");
    const correctCountEl = document.getElementById("correctCount");
    const accuracyEl = document.getElementById("accuracy");
    const stageUnlockMessage = document.getElementById("stageUnlockMessage");
    const backToMapFromResults = document.getElementById("backToMapFromResults");

    const langToggle = document.getElementById("langToggle");
    const langToggleQuiz = document.getElementById("langToggleQuiz");

    const confettiCanvas = document.getElementById("confettiCanvas");

    const correctSound = document.getElementById("correctSound");
    const wrongSound = document.getElementById("wrongSound");
    const stageCompleteSound = document.getElementById("stageCompleteSound");

    // ---------- STATE ----------
    let STATE = {
        username: null,
        password: null,
        currentStageIndex: 0, // 0-based stage index
        totalScore: 0,
        stages: [], // array length TOTAL_STAGES of { completed: bool, score: number }
        // quiz runtime:
        quiz: {
            stageIndex: 0,
            questions: [], // stage questions (shuffled)
            currentQ: 0,
            correctCount: 0,
            stageScore: 0,
            comboStreak: 0,
        },
        lang: DEFAULT_LANG,
    };

    // ---------- UTIL: Local Storage ----------
    function saveState() {
        try {
            localStorage.setItem(SAVE_KEY, JSON.stringify(STATE));
        } catch (e) {
            console.warn("Failed to save state:", e);
        }
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(SAVE_KEY);
            if (!raw) return false;
            const parsed = JSON.parse(raw);
            // Basic validation
            if (parsed && typeof parsed.username === "string") {
                STATE = Object.assign(STATE, parsed);
                // make sure stages array exists
                if (!Array.isArray(STATE.stages) || STATE.stages.length !== TOTAL_STAGES) {
                    STATE.stages = Array.from({ length: TOTAL_STAGES }, () => ({ completed: false, score: 0 }));
                }
                return true;
            }
        } catch (e) {
            console.warn("Failed to load state:", e);
        }
        return false;
    }

    // ---------- UTIL: Questions data fallback ----------
    // Expects global QUESTIONS_DATA with structure:
    // { stages: [ { id:1, name:{en:'...',ta:'...'}, questions: [ { id, text:{en,ta}, options: [{en,ta}], answerIndex } ] } ] }
    function ensureQuestionsData() {
        if (typeof window.QUESTIONS_DATA === "object" && Array.isArray(window.QUESTIONS_DATA.stages)) {
            // Basic normalization check: ensure each stage has 20 questions
            for (let i = 0; i < TOTAL_STAGES; i++) {
                const stage = window.QUESTIONS_DATA.stages[i];
                if (!stage) {
                    window.QUESTIONS_DATA.stages[i] = {
                        id: i + 1,
                        name: { en: `Stage ${i + 1}`, ta: `நிலை ${i + 1}` },
                        questions: makeDummyQuestions(i),
                    };
                } else if (!Array.isArray(stage.questions) || stage.questions.length < QUESTIONS_PER_STAGE) {
                    stage.questions = makeDummyQuestions(i);
                }
            }
        } else {
            // no QUESTIONS_DATA provided - create fallback
            window.QUESTIONS_DATA = { stages: [] };
            for (let i = 0; i < TOTAL_STAGES; i++) {
                window.QUESTIONS_DATA.stages.push({
                    id: i + 1,
                    name: { en: `Stage ${i + 1}`, ta: `நிலை ${i + 1}` },
                    questions: makeDummyQuestions(i),
                });
            }
        }
    }

    function makeDummyQuestions(stageIndex) {
        const stagesQuestions = [
            // Stage 1: Arrays & Strings Basics (English + Tamil)
            [{
                    q: {
                        en: "What is the index of the first element in an array?",
                        ta: "ஒரு வரிசையின் முதல் கூறின் குறியீடு என்ன?"
                    },
                    opts: [
                        { en: "1", ta: "1" },
                        { en: "0", ta: "0" },
                        { en: "-1", ta: "-1" },
                        { en: "Depends on language", ta: "மொழியைப் பொறுத்தது" }
                    ],
                    ans: 1
                },
                {
                    q: {
                        en: "Which data structure stores elements of the same type in contiguous memory?",
                        ta: "எந்த தரவு அமைப்பு ஒரே வகையான கூறுகளை தொடர்ச்சியான நினைவகத்தில் சேமிக்கிறது?"
                    },
                    opts: [
                        { en: "Array", ta: "வரிசை" },
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Map", ta: "வரைபடம்" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "Which of these methods gives the length of a string in JavaScript?",
                        ta: "JavaScript இல் எந்த முறை ஒரு சரத்தின் நீளத்தை வழங்குகிறது?"
                    },
                    opts: [
                        { en: "str.len()", ta: "str.len()" },
                        { en: "length(str)", ta: "length(str)" },
                        { en: "str.length", ta: "str.length" },
                        { en: "size(str)", ta: "size(str)" }
                    ],
                    ans: 2
                },
                {
                    q: {
                        en: "Which symbol is used to concatenate strings in most programming languages?",
                        ta: "பெரும்பாலான நிரலாக்க மொழிகளில் சரங்களை இணைக்க எந்த குறி பயன்படுத்தப்படுகிறது?"
                    },
                    opts: [
                        { en: "+", ta: "+" },
                        { en: "&", ta: "&" },
                        { en: "%", ta: "%" },
                        { en: "#", ta: "#" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "Which array method removes the last element?",
                        ta: "எந்த வரிசை முறை கடைசி கூறை அகற்றுகிறது?"
                    },
                    opts: [
                        { en: "push()", ta: "push()" },
                        { en: "pop()", ta: "pop()" },
                        { en: "shift()", ta: "shift()" },
                        { en: "slice()", ta: "slice()" }
                    ],
                    ans: 1
                },
                {
                    q: {
                        en: "In C, what is the base address of an array?",
                        ta: "C இல், ஒரு வரிசையின் அடிப்படை முகவரி என்ன?"
                    },
                    opts: [
                        { en: "First element", ta: "முதல் கூறு" },
                        { en: "Middle element", ta: "நடுத்தர கூறு" },
                        { en: "Last element", ta: "கடைசி கூறு" },
                        { en: "None", ta: "யாருமில்லை" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "Which of the following reverses a string in Python?",
                        ta: "பின்வரும் எந்த ஒன்று Python இல் ஒரு சரத்தை மறுப்புறச் செய்கிறது?"
                    },
                    opts: [
                        { en: "str[::-1]", ta: "str[::-1]" },
                        { en: "reverse(str)", ta: "reverse(str)" },
                        { en: "str.reverse()", ta: "str.reverse()" },
                        { en: "rev(str)", ta: "rev(str)" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "Which is valid declaration of an array in C?",
                        ta: "C இல் வரிசையை சரியாக அறிவிப்பது எது?"
                    },
                    opts: [
                        { en: "int arr[];", ta: "int arr[];" },
                        { en: "int arr[5];", ta: "int arr[5];" },
                        { en: "arr int[5];", ta: "arr int[5];" },
                        { en: "array arr(5);", ta: "array arr(5);" }
                    ],
                    ans: 1
                },
                {
                    q: {
                        en: "What is the output of 'abc'.charAt(1) in JavaScript?",
                        ta: "JavaScript இல் 'abc'.charAt(1) என்றால் வெளியீடு என்ன?"
                    },
                    opts: [
                        { en: "a", ta: "a" },
                        { en: "b", ta: "b" },
                        { en: "c", ta: "c" },
                        { en: "undefined", ta: "வரையறுக்கப்படவில்லை" }
                    ],
                    ans: 1
                },
                {
                    q: {
                        en: "Which data type is used to store a sequence of characters?",
                        ta: "எழுத்துக்களின் வரிசையை சேமிக்க எந்த தரவு வகை பயன்படுத்தப்படுகிறது?"
                    },
                    opts: [
                        { en: "int", ta: "int" },
                        { en: "float", ta: "float" },
                        { en: "string", ta: "string" },
                        { en: "char", ta: "char" }
                    ],
                    ans: 2
                },
                {
                    q: {
                        en: "Which function is used to find the length of an array in Python?",
                        ta: "Python இல் ஒரு வரிசையின் நீளத்தை கண்டறிய எந்த செயல்பாடு பயன்படுத்தப்படுகிறது?"
                    },
                    opts: [
                        { en: "length()", ta: "length()" },
                        { en: "count()", ta: "count()" },
                        { en: "size()", ta: "size()" },
                        { en: "len()", ta: "len()" }
                    ],
                    ans: 3
                },
                {
                    q: {
                        en: "What will 'hello'.toUpperCase() return in JavaScript?",
                        ta: "JavaScript இல் 'hello'.toUpperCase() என்ன திரும்ப அளிக்கும்?"
                    },
                    opts: [
                        { en: "HELLO", ta: "HELLO" },
                        { en: "Hello", ta: "Hello" },
                        { en: "hello", ta: "hello" },
                        { en: "error", ta: "பிழை" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "Which array method adds a new element to the end of an array?",
                        ta: "ஒரு வரிசையின் கடைசியில் புதிய கூறை சேர்க்க எந்த முறை பயன்படுத்தப்படுகிறது?"
                    },
                    opts: [
                        { en: "push()", ta: "push()" },
                        { en: "pop()", ta: "pop()" },
                        { en: "shift()", ta: "shift()" },
                        { en: "splice()", ta: "splice()" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "In C, what is the index of the last element in an array of size n?",
                        ta: "C இல், அளவு n கொண்ட வரிசையின் கடைசி கூறின் குறியீடு என்ன?"
                    },
                    opts: [
                        { en: "n", ta: "n" },
                        { en: "n+1", ta: "n+1" },
                        { en: "n-1", ta: "n-1" },
                        { en: "0", ta: "0" }
                    ],
                    ans: 2
                },
                {
                    q: {
                        en: "Which method splits a string into an array in JavaScript?",
                        ta: "JavaScript இல் ஒரு சரத்தை வரிசையாகப் பிரிக்க எந்த முறை பயன்படுத்தப்படுகிறது?"
                    },
                    opts: [
                        { en: "divide()", ta: "divide()" },
                        { en: "split()", ta: "split()" },
                        { en: "slice()", ta: "slice()" },
                        { en: "separate()", ta: "separate()" }
                    ],
                    ans: 1
                },
                {
                    q: {
                        en: "Which symbol is used to access array elements in C?",
                        ta: "C இல் வரிசை கூறுகளை அணுக எந்த குறி பயன்படுத்தப்படுகிறது?"
                    },
                    opts: [
                        { en: "()", ta: "()" },
                        { en: "{}", ta: "{}" },
                        { en: "[]", ta: "[]" },
                        { en: "<>", ta: "<>" }
                    ],
                    ans: 2
                },
                {
                    q: {
                        en: "In Java, which of the following correctly declares a string variable?",
                        ta: "Java இல் பின்வரும் எந்த ஒன்று ஒரு சரம் மாறியை சரியாக அறிவிக்கிறது?"
                    },
                    opts: [
                        { en: "String s = 'Hello';", ta: "String s = 'Hello';" },
                        { en: "String s = \"Hello\";", ta: "String s = \"Hello\";" },
                        { en: "string s = Hello;", ta: "string s = Hello;" },
                        { en: "str s = 'Hello';", ta: "str s = 'Hello';" }
                    ],
                    ans: 1
                },
                {
                    q: {
                        en: "Which method is used to remove the first element of an array in JavaScript?",
                        ta: "JavaScript இல் ஒரு வரிசையின் முதல் கூறை அகற்ற எந்த முறை பயன்படுத்தப்படுகிறது?"
                    },
                    opts: [
                        { en: "shift()", ta: "shift()" },
                        { en: "pop()", ta: "pop()" },
                        { en: "splice()", ta: "splice()" },
                        { en: "delete()", ta: "delete()" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "Which of the following can be used to join array elements into a string?",
                        ta: "பின்வரும் எந்த ஒன்று வரிசை கூறுகளை ஒரு சரமாக இணைக்கப் பயன்படுகிறது?"
                    },
                    opts: [
                        { en: "connect()", ta: "connect()" },
                        { en: "combine()", ta: "combine()" },
                        { en: "join()", ta: "join()" },
                        { en: "merge()", ta: "merge()" }
                    ],
                    ans: 2
                },
                {
                    q: {
                        en: "Which function compares two strings in C?",
                        ta: "C இல் இரண்டு சரங்களை ஒப்பிட எந்த செயல்பாடு பயன்படுத்தப்படுகிறது?"
                    },
                    opts: [
                        { en: "compare()", ta: "compare()" },
                        { en: "strcmp()", ta: "strcmp()" },
                        { en: "strcompare()", ta: "strcompare()" },
                        { en: "stringcmp()", ta: "stringcmp()" }
                    ],
                    ans: 1
                }
            ],
            // Stage 2: Loops & Functions (English + Tamil)
            [{
                    q: { en: "Which loop runs at least once even if the condition is false?", ta: "நிபந்தனை தவறானதாக இருந்தாலும் குறைந்தது ஒருமுறை இயங்கும் சுற்று எது?" },
                    opts: [
                        { en: "for loop", ta: "for சுற்று" },
                        { en: "while loop", ta: "while சுற்று" },
                        { en: "do-while loop", ta: "do-while சுற்று" },
                        { en: "nested loop", ta: "உள் சுற்று" }
                    ],
                    ans: 2
                },
                {
                    q: { en: "In JavaScript, how do you define a function named add?", ta: "JavaScript இல் 'add' என்ற செயல்பாட்டை எப்படி வரையறைப்பது?" },
                    opts: [
                        { en: "function = add()", ta: "function = add()" },
                        { en: "function add() {}", ta: "function add() {}" },
                        { en: "def add()", ta: "def add()" },
                        { en: "func add()", ta: "func add()" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "Which keyword is used to stop a loop prematurely?", ta: "ஒரு சுற்றை நடுவில் நிறுத்த எந்த விசைச்சொல் பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "continue", ta: "continue" },
                        { en: "stop", ta: "stop" },
                        { en: "break", ta: "break" },
                        { en: "exit", ta: "exit" }
                    ],
                    ans: 2
                },
                {
                    q: { en: "A function that calls itself is known as?", ta: "தன்னைத் தானே அழைக்கும் செயல்பாடு என்ன அழைக்கப்படுகிறது?" },
                    opts: [
                        { en: "Recursive function", ta: "மறைசெயல்பாடு" },
                        { en: "Nested function", ta: "உள் செயல்பாடு" },
                        { en: "Inline function", ta: "இணை செயல்பாடு" },
                        { en: "Lambda", ta: "லாம்டா" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What does the 'return' keyword do in a function?", ta: "'return' விசைச்சொல் ஒரு செயல்பாட்டில் என்ன செய்கிறது?" },
                    opts: [
                        { en: "Exits the function and sends back a value", ta: "செயல்பாட்டை நிறுத்தி ஒரு மதிப்பை திருப்பி அனுப்பும்" },
                        { en: "Repeats the function", ta: "செயல்பாட்டை மீண்டும் செய்கிறது" },
                        { en: "Pauses the function", ta: "செயல்பாட்டை இடைநிறுத்துகிறது" },
                        { en: "None", ta: "யாருமில்லை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which loop is best when the number of iterations is known?", ta: "சுற்றுகள் எண்ணிக்கை முன்னமே தெரிந்தால் எந்த சுற்று சிறந்தது?" },
                    opts: [
                        { en: "for loop", ta: "for சுற்று" },
                        { en: "while loop", ta: "while சுற்று" },
                        { en: "do-while loop", ta: "do-while சுற்று" },
                        { en: "infinite loop", ta: "முடிவற்ற சுற்று" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What will 'continue' statement do in a loop?", ta: "சுற்றில் 'continue' கூறு என்ன செய்கிறது?" },
                    opts: [
                        { en: "Terminates the loop", ta: "சுற்றை நிறுத்துகிறது" },
                        { en: "Skips current iteration", ta: "தற்போதைய முறைச்சுழற்சியை தவிர்க்கிறது" },
                        { en: "Restarts the loop", ta: "சுற்றை மீண்டும் தொடங்குகிறது" },
                        { en: "None", ta: "யாருமில்லை" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "Which keyword is used to define a function in Python?", ta: "Python இல் ஒரு செயல்பாட்டை வரையறைக்க எந்த விசைச்சொல் பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "function", ta: "function" },
                        { en: "func", ta: "func" },
                        { en: "define", ta: "define" },
                        { en: "def", ta: "def" }
                    ],
                    ans: 3
                },
                {
                    q: { en: "What is an infinite loop?", ta: "முடிவற்ற சுற்று என்றால் என்ன?" },
                    opts: [
                        { en: "Loop that never ends", ta: "எப்போதும் முடிவடையாத சுற்று" },
                        { en: "Loop that runs twice", ta: "இரண்டு முறை இயங்கும் சுற்று" },
                        { en: "Loop that stops suddenly", ta: "திடீரென நிற்கும் சுற்று" },
                        { en: "None", ta: "யாருமில்லை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of these is not a valid loop?", ta: "பின்வரும் எது செல்லுபடியாகும் சுற்று அல்ல?" },
                    opts: [
                        { en: "for", ta: "for" },
                        { en: "while", ta: "while" },
                        { en: "loop", ta: "loop" },
                        { en: "do-while", ta: "do-while" }
                    ],
                    ans: 2
                },
                {
                    q: {
                        en: "Which loop checks the condition before executing the block of code?",
                        ta: "குறியீட்டு தொகுதியை இயக்குவதற்கு முன் நிபந்தனையைச் சரிபார்க்கும் சுற்று எது?"
                    },
                    opts: [
                        { en: "do-while loop", ta: "do-while சுற்று" },
                        { en: "for loop", ta: "for சுற்று" },
                        { en: "while loop", ta: "while சுற்று" },
                        { en: "nested loop", ta: "உள் சுற்று" }
                    ],
                    ans: 2
                },
                {
                    q: {
                        en: "What is the output of: for(let i=0;i<3;i++){console.log(i);}?",
                        ta: "for(let i=0;i<3;i++){console.log(i);} என்றால் வெளியீடு என்ன?"
                    },
                    opts: [
                        { en: "0 1 2", ta: "0 1 2" },
                        { en: "1 2 3", ta: "1 2 3" },
                        { en: "0 1 2 3", ta: "0 1 2 3" },
                        { en: "Infinite loop", ta: "முடிவற்ற சுற்று" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "In C, how do you declare a function that returns an integer?",
                        ta: "C இல் முழு எண் மதிப்பைத் திருப்பும் செயல்பாட்டை எப்படி அறிவிப்பது?"
                    },
                    opts: [
                        { en: "int func();", ta: "int func();" },
                        { en: "function int func();", ta: "function int func();" },
                        { en: "def func(): int", ta: "def func(): int" },
                        { en: "integer func()", ta: "integer func()" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "Which keyword is used to skip the rest of the current loop iteration?",
                        ta: "தற்போதைய சுற்று முறைச்சுழற்சியின் மீதியைக் கடக்க எந்த விசைச்சொல் பயன்படுத்தப்படுகிறது?"
                    },
                    opts: [
                        { en: "stop", ta: "stop" },
                        { en: "exit", ta: "exit" },
                        { en: "continue", ta: "continue" },
                        { en: "skip", ta: "skip" }
                    ],
                    ans: 2
                },
                {
                    q: {
                        en: "What is the main purpose of a loop?",
                        ta: "ஒரு சுற்றின் முக்கிய நோக்கம் என்ன?"
                    },
                    opts: [
                        { en: "Repeat code multiple times", ta: "குறியீட்டை பல முறை மீண்டும் செய்" },
                        { en: "Stop code execution", ta: "குறியீட்டை நிறுத்து" },
                        { en: "Store data", ta: "தரவை சேமி" },
                        { en: "Display output", ta: "வெளியீட்டை காட்டு" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "In Python, what is the correct syntax to define a function named greet?",
                        ta: "Python இல் greet என்ற செயல்பாட்டை வரையறைக்கும் சரியான வடிவம் எது?"
                    },
                    opts: [
                        { en: "func greet():", ta: "func greet():" },
                        { en: "def greet():", ta: "def greet():" },
                        { en: "function greet():", ta: "function greet():" },
                        { en: "define greet():", ta: "define greet():" }
                    ],
                    ans: 1
                },
                {
                    q: {
                        en: "Which part of a for loop runs after each iteration?",
                        ta: "ஒரு for சுற்றின் ஒவ்வொரு முறைச்சுழற்சிக்குப் பிறகும் எந்த பகுதி இயங்கும்?"
                    },
                    opts: [
                        { en: "Initialization", ta: "துவக்கநிலை" },
                        { en: "Condition", ta: "நிபந்தனை" },
                        { en: "Update expression", ta: "புதுப்பிப்பு வெளிப்பாடு" },
                        { en: "Return statement", ta: "திருப்பு கூறு" }
                    ],
                    ans: 2
                },
                {
                    q: {
                        en: "What happens if the condition in a while loop is never false?",
                        ta: "while சுற்றில் நிபந்தனை ஒருபோதும் தவறாக மாறாவிட்டால் என்ன நடக்கும்?"
                    },
                    opts: [
                        { en: "It runs once", ta: "ஒருமுறை இயங்கும்" },
                        { en: "It doesn’t run", ta: "இயங்காது" },
                        { en: "Infinite loop occurs", ta: "முடிவற்ற சுற்று ஏற்படும்" },
                        { en: "Syntax error", ta: "செயல்முறை பிழை" }
                    ],
                    ans: 2
                },
                {
                    q: {
                        en: "Which keyword is used in JavaScript to return a value from a function?",
                        ta: "JavaScript இல் செயல்பாட்டிலிருந்து ஒரு மதிப்பை திருப்ப எந்த விசைச்சொல் பயன்படுத்தப்படுகிறது?"
                    },
                    opts: [
                        { en: "give", ta: "give" },
                        { en: "return", ta: "return" },
                        { en: "output", ta: "output" },
                        { en: "result", ta: "result" }
                    ],
                    ans: 1
                },
                {
                    q: {
                        en: "What is a nested loop?",
                        ta: "உள் சுற்று என்றால் என்ன?"
                    },
                    opts: [
                        { en: "A loop inside another loop", ta: "மற்றொரு சுற்றுக்குள் உள்ள சுற்று" },
                        { en: "A loop with one condition", ta: "ஒரு நிபந்தனையுடன் உள்ள சுற்று" },
                        { en: "A loop that never ends", ta: "முடிவற்ற சுற்று" },
                        { en: "A loop that runs only once", ta: "ஒருமுறை மட்டுமே இயங்கும் சுற்று" }
                    ],
                    ans: 0
                }
            ],
            // Stage 3: Searching & Sorting (English + Tamil)
            [{
                    q: { en: "Which searching algorithm works only on sorted arrays?", ta: "எந்த தேடல் الگொரிதம் வரிசைப்படுத்தப்பட்ட வரிசைகளில் மட்டுமே வேலை செய்கிறது?" },
                    opts: [
                        { en: "Linear Search", ta: "நேரியல் தேடல்" },
                        { en: "Binary Search", ta: "இருமை தேடல்" },
                        { en: "Hash Search", ta: "ஹாஷ் தேடல்" },
                        { en: "Jump Search", ta: "ஜம்ப் தேடல்" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "What is the time complexity of binary search?", ta: "இருமை தேடலின் நேர சிக்கல்நிலை என்ன?" },
                    opts: [
                        { en: "O(n)", ta: "O(n)" },
                        { en: "O(log n)", ta: "O(log n)" },
                        { en: "O(n log n)", ta: "O(n log n)" },
                        { en: "O(1)", ta: "O(1)" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "Which sorting algorithm repeatedly selects the smallest element and places it at the beginning?", ta: "எந்த வரிசைப்படுத்தல் الگொரிதம் ஒவ்வொரு முறை சிறிய கூறை தேர்ந்தெடுத்து தொடக்கத்தில் வைக்கிறது?" },
                    opts: [
                        { en: "Selection Sort", ta: "தேர்வு வரிசைப்படுத்தல்" },
                        { en: "Bubble Sort", ta: "பொதி வரிசைப்படுத்தல்" },
                        { en: "Insertion Sort", ta: "நுழைவு வரிசைப்படுத்தல்" },
                        { en: "Quick Sort", ta: "விரைவு வரிசைப்படுத்தல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which sorting algorithm compares adjacent elements and swaps them?", ta: "அருகிலுள்ள கூறுகளை ஒப்பிட்டு மாற்றும் வரிசைப்படுத்தல் எது?" },
                    opts: [
                        { en: "Merge Sort", ta: "இணை வரிசைப்படுத்தல்" },
                        { en: "Bubble Sort", ta: "பொதி வரிசைப்படுத்தல்" },
                        { en: "Heap Sort", ta: "குவியல் வரிசைப்படுத்தல்" },
                        { en: "Selection Sort", ta: "தேர்வு வரிசைப்படுத்தல்" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "Which of the following sorting algorithms is not comparison-based?", ta: "பின்வரும் எந்த வரிசைப்படுத்தல் الگொரிதம் ஒப்பீட்டின் அடிப்படையில் இல்லை?" },
                    opts: [
                        { en: "Counting Sort", ta: "எண்ணும் வரிசைப்படுத்தல்" },
                        { en: "Merge Sort", ta: "இணை வரிசைப்படுத்தல்" },
                        { en: "Quick Sort", ta: "விரைவு வரிசைப்படுத்தல்" },
                        { en: "Bubble Sort", ta: "பொதி வரிசைப்படுத்தல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the best-case time complexity of Bubble Sort?", ta: "பொதி வரிசைப்படுத்தலின் சிறந்த நிலை நேர சிக்கல்நிலை என்ன?" },
                    opts: [
                        { en: "O(n)", ta: "O(n)" },
                        { en: "O(n²)", ta: "O(n²)" },
                        { en: "O(log n)", ta: "O(log n)" },
                        { en: "O(n log n)", ta: "O(n log n)" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which algorithm uses the divide and conquer technique?", ta: "எந்த الگொரிதம் பிரி மற்றும் வெல் (Divide & Conquer) நுட்பத்தை பயன்படுத்துகிறது?" },
                    opts: [
                        { en: "Quick Sort", ta: "விரைவு வரிசைப்படுத்தல்" },
                        { en: "Bubble Sort", ta: "பொதி வரிசைப்படுத்தல்" },
                        { en: "Selection Sort", ta: "தேர்வு வரிசைப்படுத்தல்" },
                        { en: "Counting Sort", ta: "எண்ணும் வரிசைப்படுத்தல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "In linear search, the time complexity in the worst case is?", ta: "நேரியல் தேடலில், மோசமான நிலையில் நேர சிக்கல்நிலை என்ன?" },
                    opts: [
                        { en: "O(n)", ta: "O(n)" },
                        { en: "O(log n)", ta: "O(log n)" },
                        { en: "O(n²)", ta: "O(n²)" },
                        { en: "O(1)", ta: "O(1)" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which sorting algorithm is considered the fastest on average?", ta: "சராசரியாக எந்த வரிசைப்படுத்தல் الگொரிதம் வேகமானது என்று கருதப்படுகிறது?" },
                    opts: [
                        { en: "Quick Sort", ta: "விரைவு வரிசைப்படுத்தல்" },
                        { en: "Bubble Sort", ta: "பொதி வரிசைப்படுத்தல்" },
                        { en: "Selection Sort", ta: "தேர்வு வரிசைப்படுத்தல்" },
                        { en: "Insertion Sort", ta: "நுழைவு வரிசைப்படுத்தல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of these algorithms uses merging of subarrays?", ta: "இந்த الگொரிதங்களில் எது துணைவரிசைகளை இணைக்கிறது?" },
                    opts: [
                        { en: "Merge Sort", ta: "இணை வரிசைப்படுத்தல்" },
                        { en: "Quick Sort", ta: "விரைவு வரிசைப்படுத்தல்" },
                        { en: "Heap Sort", ta: "குவியல் வரிசைப்படுத்தல்" },
                        { en: "Counting Sort", ta: "எண்ணும் வரிசைப்படுத்தல்" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "What is the main disadvantage of linear search?",
                        ta: "நேரியல் தேடலின் முக்கிய குறைபாடு என்ன?"
                    },
                    opts: [
                        { en: "Works only on sorted data", ta: "வரிசைப்படுத்தப்பட்ட தரவில் மட்டுமே வேலை செய்கிறது" },
                        { en: "Slow for large datasets", ta: "பெரிய தரவுக்கட்டங்களுக்குப் பிழை" },
                        { en: "Difficult to implement", ta: "செயல்படுத்த கடினம்" },
                        { en: "Uses too much memory", ta: "அதிக நினைவகம் பயன்படுத்துகிறது" }
                    ],
                    ans: 1
                },
                {
                    q: {
                        en: "In binary search, what happens if the target element is not found?",
                        ta: "இருமை தேடலில் இலக்கு கூறு கிடைக்காவிட்டால் என்ன நடக்கும்?"
                    },
                    opts: [
                        { en: "It returns -1", ta: "இது -1 திருப்பும்" },
                        { en: "It stops immediately", ta: "உடனே நிற்கும்" },
                        { en: "It keeps looping infinitely", ta: "முடிவில்லாமல் சுற்றும்" },
                        { en: "It crashes", ta: "பிழை ஏற்படும்" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "Which sorting algorithm inserts elements into their correct position one by one?",
                        ta: "எந்த வரிசைப்படுத்தல் الگொரிதம் கூறுகளை ஒன்றன்பின் ஒன்றாக சரியான இடத்தில் நுழைக்கிறது?"
                    },
                    opts: [
                        { en: "Bubble Sort", ta: "பொதி வரிசைப்படுத்தல்" },
                        { en: "Insertion Sort", ta: "நுழைவு வரிசைப்படுத்தல்" },
                        { en: "Merge Sort", ta: "இணை வரிசைப்படுத்தல்" },
                        { en: "Selection Sort", ta: "தேர்வு வரிசைப்படுத்தல்" }
                    ],
                    ans: 1
                },
                {
                    q: {
                        en: "Which data structure is used in Heap Sort?",
                        ta: "Heap Sort இல் எந்த தரவு அமைப்பு பயன்படுத்தப்படுகிறது?"
                    },
                    opts: [
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Heap", ta: "குவியல்" },
                        { en: "Tree", ta: "மரம்" }
                    ],
                    ans: 2
                },
                {
                    q: {
                        en: "What is the average case complexity of Quick Sort?",
                        ta: "Quick Sort இன் சராசரி நிலை நேர சிக்கல்நிலை என்ன?"
                    },
                    opts: [
                        { en: "O(n²)", ta: "O(n²)" },
                        { en: "O(log n)", ta: "O(log n)" },
                        { en: "O(n log n)", ta: "O(n log n)" },
                        { en: "O(1)", ta: "O(1)" }
                    ],
                    ans: 2
                },
                {
                    q: {
                        en: "Which sorting algorithm is stable among the following?",
                        ta: "பின்வரும் எந்த வரிசைப்படுத்தல் الگொரிதம் நிலையானது?"
                    },
                    opts: [
                        { en: "Merge Sort", ta: "இணை வரிசைப்படுத்தல்" },
                        { en: "Quick Sort", ta: "விரைவு வரிசைப்படுத்தல்" },
                        { en: "Heap Sort", ta: "குவியல் வரிசைப்படுத்தல்" },
                        { en: "Selection Sort", ta: "தேர்வு வரிசைப்படுத்தல்" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "Which algorithm divides the array into smaller parts and sorts them?",
                        ta: "எந்த الگொரிதம் வரிசையை சிறிய பகுதிகளாகப் பிரித்து அவற்றை வரிசைப்படுத்துகிறது?"
                    },
                    opts: [
                        { en: "Merge Sort", ta: "இணை வரிசைப்படுத்தல்" },
                        { en: "Insertion Sort", ta: "நுழைவு வரிசைப்படுத்தல்" },
                        { en: "Counting Sort", ta: "எண்ணும் வரிசைப்படுத்தல்" },
                        { en: "Bubble Sort", ta: "பொதி வரிசைப்படுத்தல்" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "Which searching technique checks each element one by one?",
                        ta: "எந்த தேடல் நுட்பம் ஒவ்வொரு கூறையும் ஒன்றன்பின் ஒன்றாகச் சரிபார்க்கிறது?"
                    },
                    opts: [
                        { en: "Binary Search", ta: "இருமை தேடல்" },
                        { en: "Linear Search", ta: "நேரியல் தேடல்" },
                        { en: "Hash Search", ta: "ஹாஷ் தேடல்" },
                        { en: "Jump Search", ta: "ஜம்ப் தேடல்" }
                    ],
                    ans: 1
                },
                {
                    q: {
                        en: "Which sorting algorithm has the worst-case time complexity of O(n²)?",
                        ta: "O(n²) என்ற மோசமான நிலை நேர சிக்கல்நிலை கொண்ட வரிசைப்படுத்தல் எது?"
                    },
                    opts: [
                        { en: "Bubble Sort", ta: "பொதி வரிசைப்படுத்தல்" },
                        { en: "Merge Sort", ta: "இணை வரிசைப்படுத்தல்" },
                        { en: "Quick Sort", ta: "விரைவு வரிசைப்படுத்தல்" },
                        { en: "Heap Sort", ta: "குவியல் வரிசைப்படுத்தல்" }
                    ],
                    ans: 0
                },
                {
                    q: {
                        en: "Which algorithm sorts by counting the number of occurrences of each element?",
                        ta: "ஒவ்வொரு கூறின் நிகழ்வுகளை எண்ணி வரிசைப்படுத்தும் الگொரிதம் எது?"
                    },
                    opts: [
                        { en: "Counting Sort", ta: "எண்ணும் வரிசைப்படுத்தல்" },
                        { en: "Quick Sort", ta: "விரைவு வரிசைப்படுத்தல்" },
                        { en: "Selection Sort", ta: "தேர்வு வரிசைப்படுத்தல்" },
                        { en: "Merge Sort", ta: "இணை வரிசைப்படுத்தல்" }
                    ],
                    ans: 0
                }
            ],
            // Stage 4: Recursion & Backtracking (English + Tamil)
            [{
                    q: { en: "What is recursion in programming?", ta: "பிரோக்ராமிங்கில் மறுஆராய்ச்சி என்ன?" },
                    opts: [
                        { en: "Function calling itself", ta: "சுயமாக அழைக்கும் செயல்பாடு" },
                        { en: "Looping infinitely", ta: "முடிவில்லாத சுற்றல்" },
                        { en: "Storing data", ta: "தரவை சேமித்தல்" },
                        { en: "Sorting arrays", ta: "வரிசைகளை வரிசைப்படுத்துதல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of these problems can be solved using recursion?", ta: "இந்த பிரச்சினைகளில் எது மறுஆராய்ச்சியைப் பயன்படுத்தி தீர்க்கலாம்?" },
                    opts: [
                        { en: "Factorial calculation", ta: "கோணிம் கணக்கு" },
                        { en: "Linear search", ta: "நேரியல் தேடல்" },
                        { en: "Finding max in array", ta: "வரிசையில் அதிகத்தை கண்டறிதல்" },
                        { en: "All of the above", ta: "மேலே உள்ள அனைத்தும்" }
                    ],
                    ans: 3
                },
                {
                    q: { en: "What is a base case in recursion?", ta: "மறுஆராய்ச்சியில் அடிப்படை நிலை என்ன?" },
                    opts: [
                        { en: "Condition to stop recursion", ta: "மறுஆராய்ச்சியை நிறுத்தும் நிபந்தனை" },
                        { en: "Condition to continue recursion", ta: "மறுஆராய்ச்சியை தொடரும் நிபந்தனை" },
                        { en: "Maximum recursion depth", ta: "அதிகபட்ச மறுஆராய்ச்சி ஆழம்" },
                        { en: "Returning a value", ta: "மதிப்பை திருப்பி விடுதல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of these is an example of backtracking?", ta: "இதில் எது பின்னோக்கியே செல்லும் (backtracking) உதாரணம்?" },
                    opts: [
                        { en: "Maze solving", ta: "திசை தெரியாத வழிச் சூழல் தீர்க்கல்" },
                        { en: "Bubble Sort", ta: "பொதி வரிசைப்படுத்தல்" },
                        { en: "Binary Search", ta: "இருமை தேடல்" },
                        { en: "Linear Search", ta: "நேரியல் தேடல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the main advantage of recursion?", ta: "மறுஆராய்ச்சியின் முக்கிய நன்மை என்ன?" },
                    opts: [
                        { en: "Simplifies code for complex problems", ta: "சிக்கலான பிரச்சினைகளுக்கு குறியீட்டை எளிதாக்குகிறது" },
                        { en: "Faster execution", ta: "வேகமான செயலாக்கம்" },
                        { en: "Less memory usage", ta: "குறைந்த நினைவக பயன்பாடு" },
                        { en: "Eliminates loops", ta: "சுற்றல்களை நீக்குகிறது" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of the following is NOT a recursive algorithm?", ta: "பின்வரும் எது மறுஆராய்ச்சி الگொரிதம் அல்ல?" },
                    opts: [
                        { en: "Merge Sort", ta: "இணை வரிசைப்படுத்தல்" },
                        { en: "Factorial Calculation", ta: "கோணிம் கணக்கு" },
                        { en: "Fibonacci Sequence", ta: "பிபொனாச்சி வரிசை" },
                        { en: "Linear Search", ta: "நேரியல் தேடல்" }
                    ],
                    ans: 3
                },
                {
                    q: { en: "What happens if there is no base case in recursion?", ta: "மறுஆராய்ச்சியில் அடிப்படை நிலை இல்லையெனில் என்ன நடக்கும்?" },
                    opts: [
                        { en: "Infinite recursion leading to stack overflow", ta: "முடிவில்லாத மறுஆராய்ச்சி → ஸ்டாக் ஓவர்ஃப்லோ" },
                        { en: "Function stops immediately", ta: "செயல்பாடு உடனே நிற்கும்" },
                        { en: "Program runs faster", ta: "ப்ரோக்ராம் வேகமாக இயங்கும்" },
                        { en: "Memory usage decreases", ta: "நினைவக பயன்பாடு குறையும்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which backtracking problem is commonly taught in programming courses?", ta: "பினோக்கியே செல்லும் பிரச்சினை பொதுவாக கற்றுக்கொடுக்கப்படுகிறது?" },
                    opts: [
                        { en: "N-Queens Problem", ta: "எண்-குயீன்ஸ் பிரச்சினை" },
                        { en: "Bubble Sort", ta: "பொதி வரிசைப்படுத்தல்" },
                        { en: "Binary Search", ta: "இருமை தேடல்" },
                        { en: "Stack Implementation", ta: "ஸ்டாக் செயல்பாடு" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Recursion can always be replaced by loops.", ta: "மறுஆராய்ச்சியை எப்போதும் சுற்றல்களால் மாற்றலாம்." },
                    opts: [
                        { en: "True", ta: "சரி" },
                        { en: "False", ta: "தவறு" },
                        { en: "Sometimes", ta: "சில நேரங்களில்" },
                        { en: "Depends on language", ta: "மொழியைப் பொருத்தது" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "In backtracking, what do we do when a solution path fails?", ta: "பினோக்கியே செல்லும் போது தீர்வு பாதை தோல்வியடைந்தால் என்ன செய்வது?" },
                    opts: [
                        { en: "Backtrack and try another path", ta: "மீண்டும் சென்றுபார்த்து மற்ற பாதையை முயற்சி செய்க" },
                        { en: "Stop the algorithm", ta: "அல்கொரிதத்தை நிறுத்து" },
                        { en: "Ignore the failure", ta: "தோல்வியை புறக்கணி" },
                        { en: "Restart from the beginning", ta: "தொடக்கத்தில் இருந்து மீண்டும் தொடங்கு" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which data structure is used in recursion internally?", ta: "மறுஆராய்ச்சியில் உள்மையாக எந்த தரவு அமைப்பு பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Queue", ta: "க்யூ" },
                        { en: "Array", ta: "வரிசை" },
                        { en: "Tree", ta: "மரம்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What keyword is used to call a function within itself?", ta: "ஒரு செயல்பாட்டை அதன் உள்ளே அழைக்க எந்த முக்கிய சொல் பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "self()", ta: "self()" },
                        { en: "recursive()", ta: "recursive()" },
                        { en: "function()", ta: "function()" },
                        { en: "function name()", ta: "செயல்பாட்டு பெயர்()" }
                    ],
                    ans: 3
                },
                {
                    q: { en: "What is tail recursion?", ta: "வால் மறுஆராய்ச்சி (Tail Recursion) என்றால் என்ன?" },
                    opts: [
                        { en: "Recursive call is the last statement in the function", ta: "மறுஆராய்ச்சி அழைப்பு செயல்பாட்டின் கடைசி கட்டளையாக இருக்கும்" },
                        { en: "Recursive call happens first", ta: "மறுஆராய்ச்சி அழைப்பு முதலில் நடக்கும்" },
                        { en: "No base case is used", ta: "அடிப்படை நிலை இல்லை" },
                        { en: "It uses loops internally", ta: "இது உள்மையாக சுற்றலைப் பயன்படுத்துகிறது" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of the following is a classic example of recursion?", ta: "பின்வருவனவற்றில் எது மறுஆராய்ச்சியின் கிளாசிக் உதாரணம்?" },
                    opts: [
                        { en: "Tower of Hanoi", ta: "ஹனோய் கோபுரம்" },
                        { en: "Bubble Sort", ta: "பொதி வரிசைப்படுத்தல்" },
                        { en: "Linear Search", ta: "நேரியல் தேடல்" },
                        { en: "Binary Search Tree", ta: "இருமை தேடல் மரம்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Backtracking is mainly used to solve what kind of problems?", ta: "பினோக்கிச் செல்லும் முறை எந்த வகையான பிரச்சினைகளைக் தீர்க்கப் பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Constraint satisfaction problems", ta: "கட்டுப்பாட்டு திருப்தி பிரச்சினைகள்" },
                        { en: "Sorting problems", ta: "வரிசைப்படுத்தல் பிரச்சினைகள்" },
                        { en: "Searching problems", ta: "தேடல் பிரச்சினைகள்" },
                        { en: "Arithmetic problems", ta: "எண்கணித பிரச்சினைகள்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of the following is NOT a use of backtracking?", ta: "பின்வருவனவற்றில் எது பினோக்கிச் செல்லும் முறையின் பயன்பாடு அல்ல?" },
                    opts: [
                        { en: "Sudoku Solver", ta: "சுடோகு தீர்வு" },
                        { en: "N-Queens", ta: "என்-குயீன்ஸ்" },
                        { en: "Sorting numbers", ta: "எண்களை வரிசைப்படுத்துதல்" },
                        { en: "Maze solving", ta: "திசை தெரியாத வழிச் சூழல் தீர்க்கல்" }
                    ],
                    ans: 2
                },
                {
                    q: { en: "In recursion, every function call is stored in which memory?", ta: "மறுஆராய்ச்சியில், ஒவ்வொரு செயல்பாட்டு அழைப்பும் எந்த நினைவகத்தில் சேமிக்கப்படுகிறது?" },
                    opts: [
                        { en: "Stack memory", ta: "ஸ்டாக் நினைவகம்" },
                        { en: "Heap memory", ta: "ஹீப் நினைவகம்" },
                        { en: "Static memory", ta: "நிலையான நினைவகம்" },
                        { en: "Queue memory", ta: "க்யூ நினைவகம்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Backtracking is an improvement over which technique?", ta: "பினோக்கிச் செல்லும் முறை எந்த நுட்பத்தின் மேம்படுத்தப்பட்ட வடிவம்?" },
                    opts: [
                        { en: "Brute force", ta: "முழு முயற்சி (Brute force)" },
                        { en: "Recursion", ta: "மறுஆராய்ச்சி" },
                        { en: "Greedy method", ta: "பேராசை முறை" },
                        { en: "Dynamic programming", ta: "மாறும் நிரலாக்கம்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the major drawback of recursion?", ta: "மறுஆராய்ச்சியின் முக்கிய குறைபாடு என்ன?" },
                    opts: [
                        { en: "High memory usage due to stack calls", ta: "ஸ்டாக் அழைப்புகளால் அதிக நினைவக பயன்பாடு" },
                        { en: "Code readability", ta: "குறியீட்டு வாசித்தல்" },
                        { en: "Faster execution", ta: "வேகமான செயலாக்கம்" },
                        { en: "Less accuracy", ta: "குறைந்த துல்லியம்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of these can be implemented both recursively and iteratively?", ta: "பின்வருவனவற்றில் எது மறுஆராய்ச்சியிலும் சுற்றலிலும் செயல்படுத்தலாம்?" },
                    opts: [
                        { en: "Fibonacci series", ta: "பிபொனாச்சி வரிசை" },
                        { en: "Binary Search", ta: "இருமை தேடல்" },
                        { en: "Sorting", ta: "வரிசைப்படுத்தல்" },
                        { en: "Both A and B", ta: "A மற்றும் B இரண்டும்" }
                    ],
                    ans: 3
                }
            ],
            // Stage 5: Stacks, Queues & Linked Lists (English + Tamil)
            [{
                    q: { en: "Which data structure follows LIFO (Last In First Out)?", ta: "எந்த தரவுத்துறை LIFO (கடைசியில் வந்தது முதலாவதாக வெளியேறும்) பின்பற்றுகிறது?" },
                    opts: [
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Linked List", ta: "இணைப்பட்ட பட்டியல்" },
                        { en: "Array", ta: "வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which data structure follows FIFO (First In First Out)?", ta: "எந்த தரவுத்துறை FIFO (முதலில் வந்தது முதலாவதாக வெளியேறும்) பின்பற்றுகிறது?" },
                    opts: [
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Linked List", ta: "இணைப்பட்ட பட்டியல்" },
                        { en: "Tree", ta: "மரம்" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "In a linked list, each node contains?", ta: "இணைப்பட்ட பட்டியலில், ஒவ்வொரு நொடில் என்ன இருக்கிறது?" },
                    opts: [
                        { en: "Data only", ta: "மாத்திரம் தரவு" },
                        { en: "Pointer only", ta: "மாத்திரம் குறிகோள்" },
                        { en: "Data and pointer to next node", ta: "தரவும் அடுத்த நோடு குறிகோளும்" },
                        { en: "Array reference", ta: "வரிசை குறிப்பு" }
                    ],
                    ans: 2
                },
                {
                    q: { en: "Which operation adds an element to the top of a stack?", ta: "ஸ்டாக்-இல் ஒரு கூறை மேல் சேர்ப்பது எது?" },
                    opts: [
                        { en: "Push", ta: "புஷ்" },
                        { en: "Pop", ta: "பாப்" },
                        { en: "Enqueue", ta: "என்கியூ" },
                        { en: "Insert", ta: "நுழைவு" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which operation removes an element from the front of a queue?", ta: "கியூ-இல் ஒரு கூறை முன் இருந்து நீக்கும் செயல்பாடு எது?" },
                    opts: [
                        { en: "Push", ta: "புஷ்" },
                        { en: "Pop", ta: "பாப்" },
                        { en: "Dequeue", ta: "டிகியூ" },
                        { en: "Insert", ta: "நுழைவு" }
                    ],
                    ans: 2
                },
                {
                    q: { en: "In a singly linked list, traversal is possible in how many directions?", ta: "ஒரே இணைப்பட்ட பட்டியலில், எத்தனை திசைகளில் சுற்றுலா செய்யலாம்?" },
                    opts: [
                        { en: "One direction", ta: "ஒரே திசை" },
                        { en: "Both directions", ta: "இரு திசைகள்" },
                        { en: "Depends on implementation", ta: "நிரல் செயல்பாட்டின்படி" },
                        { en: "None", ta: "ஏதுமில்லை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which linked list allows traversal in both directions?", ta: "இரு திசைகளிலும் சுற்றுலா செய்ய எந்த இணைப்பட்ட பட்டியல் அனுமதிக்கிறது?" },
                    opts: [
                        { en: "Singly Linked List", ta: "ஒரே இணைப்பட்ட பட்டியல்" },
                        { en: "Doubly Linked List", ta: "இருமுக இணைப்பட்ட பட்டியல்" },
                        { en: "Circular Linked List", ta: "சுற்று இணைப்பட்ட பட்டியல்" },
                        { en: "Stack", ta: "ஸ்டாக்" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "What is the time complexity of accessing the nth element in a singly linked list?", ta: "ஒரே இணைப்பட்ட பட்டியலில் n-ஆம் கூறை அணுகும் நேர சிக்கல்நிலை என்ன?" },
                    opts: [
                        { en: "O(1)", ta: "O(1)" },
                        { en: "O(n)", ta: "O(n)" },
                        { en: "O(log n)", ta: "O(log n)" },
                        { en: "O(n²)", ta: "O(n²)" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "Which operation is used to check the top element of a stack without removing it?", ta: "ஸ்டாக்-இல் மேலுள்ள கூறை நீக்காமல் பார்க்கும் செயல்பாடு எது?" },
                    opts: [
                        { en: "Push", ta: "புஷ்" },
                        { en: "Pop", ta: "பாப்" },
                        { en: "Peek", ta: "பீக்" },
                        { en: "Top", ta: "டாப்" }
                    ],
                    ans: 2
                },
                {
                    q: { en: "Which of these is NOT a type of linked list?", ta: "இதில் எது இணைப்பட்ட பட்டியல் வகை அல்ல?" },
                    opts: [
                        { en: "Singly Linked List", ta: "ஒரே இணைப்பட்ட பட்டியல்" },
                        { en: "Doubly Linked List", ta: "இருமுக இணைப்பட்ட பட்டியல்" },
                        { en: "Circular Linked List", ta: "சுற்று இணைப்பட்ட பட்டியல்" },
                        { en: "Stack List", ta: "ஸ்டாக் பட்டியல்" }
                    ],
                    ans: 3
                },
                {
                    q: { en: "Which data structure can be used to implement recursion?", ta: "மறுஆராய்ச்சியை செயல்படுத்த எந்த தரவு அமைப்பு பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Array", ta: "வரிசை" },
                        { en: "Graph", ta: "வரைபடம்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What happens when we try to pop from an empty stack?", ta: "காலியான ஸ்டாக்-இல் இருந்து பாப் செய்ய முயற்சித்தால் என்ன நடக்கும்?" },
                    opts: [
                        { en: "Underflow error", ta: "அண்டர்ஃப்லோ பிழை" },
                        { en: "Overflow error", ta: "ஓவர்ஃப்லோ பிழை" },
                        { en: "Segmentation fault", ta: "பிரிவுத்தொகை பிழை" },
                        { en: "No effect", ta: "எந்த தாக்கமும் இல்லை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What happens when we push into a full stack?", ta: "முழு ஸ்டாக்-இல் புஷ் செய்தால் என்ன நடக்கும்?" },
                    opts: [
                        { en: "Overflow error", ta: "ஓவர்ஃப்லோ பிழை" },
                        { en: "Underflow error", ta: "அண்டர்ஃப்லோ பிழை" },
                        { en: "Stack resets", ta: "ஸ்டாக் மீண்டும் தொடங்கும்" },
                        { en: "Nothing happens", ta: "எதுவும் நடக்காது" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which operation inserts an element at the rear of a queue?", ta: "கியூ-இன் பின்புறத்தில் கூறை சேர்க்கும் செயல்பாடு எது?" },
                    opts: [
                        { en: "Enqueue", ta: "என்கியூ" },
                        { en: "Dequeue", ta: "டிகியூ" },
                        { en: "Push", ta: "புஷ்" },
                        { en: "Pop", ta: "பாப்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which type of queue allows insertion and deletion from both ends?", ta: "இரு முனைகளிலிருந்தும் சேர்த்தல், நீக்குதல் அனுமதிக்கும் கியூ வகை எது?" },
                    opts: [
                        { en: "Deque", ta: "டீக் (Deque)" },
                        { en: "Circular Queue", ta: "சுற்று கியூ" },
                        { en: "Priority Queue", ta: "முன்னுரிமை கியூ" },
                        { en: "Simple Queue", ta: "எளிய கியூ" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "In a circular linked list, the last node points to?", ta: "சுற்று இணைப்பட்ட பட்டியலில் கடைசி நோடு எதைச் சுட்டுகிறது?" },
                    opts: [
                        { en: "First node", ta: "முதல் நோடு" },
                        { en: "NULL", ta: "NULL" },
                        { en: "Middle node", ta: "நடுத்தர நோடு" },
                        { en: "Itself", ta: "தானே" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of the following is used to implement a browser's back button?", ta: "ப்ரௌசரின் பின்செல் பொத்தானை செயல்படுத்த எது பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Linked List", ta: "இணைப்பட்ட பட்டியல்" },
                        { en: "Tree", ta: "மரம்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which data structure is best suited for scheduling processes?", ta: "செயல்முறைகளை திட்டமிட எந்த தரவு அமைப்பு சிறந்தது?" },
                    opts: [
                        { en: "Queue", ta: "கியூ" },
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Graph", ta: "வரைபடம்" },
                        { en: "Array", ta: "வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "In linked lists, dynamic memory allocation helps to?", ta: "இணைப்பட்ட பட்டியல்களில், இயக்க நினைவக ஒதுக்கீடு எதற்கு உதவுகிறது?" },
                    opts: [
                        { en: "Avoid wasting memory", ta: "நினைவக வீணை தவிர்க்க" },
                        { en: "Speed up traversal", ta: "சுற்றலை வேகப்படுத்த" },
                        { en: "Reduce code size", ta: "குறியீட்டு அளவை குறைக்க" },
                        { en: "Simplify syntax", ta: "இலக்கணத்தை எளிதாக்க" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which data structure is ideal for undo operations?", ta: "அன்டூ (Undo) செயல்பாட்டிற்கு எந்த தரவு அமைப்பு சிறந்தது?" },
                    opts: [
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Linked List", ta: "இணைப்பட்ட பட்டியல்" },
                        { en: "Tree", ta: "மரம்" }
                    ],
                    ans: 0
                }
            ],
            // Stage 6: Recursion & Searching (English + Tamil)
            [{
                    q: { en: "Which searching algorithm uses divide and conquer?", ta: "எந்த தேடல் அல்கொரிதம் பகிர்ந்து வல்லமை முறையை பயன்படுத்துகிறது?" },
                    opts: [
                        { en: "Binary Search", ta: "இருமை தேடல்" },
                        { en: "Linear Search", ta: "நேரியல் தேடல்" },
                        { en: "Stack Search", ta: "ஸ்டாக் தேடல்" },
                        { en: "Queue Search", ta: "கியூ தேடல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the time complexity of linear search?", ta: "நேரியல் தேடலின் நேர சிக்கல்நிலை என்ன?" },
                    opts: [
                        { en: "O(n)", ta: "O(n)" },
                        { en: "O(log n)", ta: "O(log n)" },
                        { en: "O(n²)", ta: "O(n²)" },
                        { en: "O(1)", ta: "O(1)" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the time complexity of binary search on a sorted array?", ta: "வரிசைப்படுத்தப்பட்ட வரிசையில் இருமை தேடலின் நேர சிக்கல்நிலை என்ன?" },
                    opts: [
                        { en: "O(n)", ta: "O(n)" },
                        { en: "O(log n)", ta: "O(log n)" },
                        { en: "O(n²)", ta: "O(n²)" },
                        { en: "O(1)", ta: "O(1)" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "Which of the following is a recursive approach?", ta: "பின்வருவனில் எது மறுஆராய்ச்சி முறையாகும்?" },
                    opts: [
                        { en: "Factorial calculation", ta: "கோணிம் கணக்கு" },
                        { en: "Finding maximum in array", ta: "வரிசையில் அதிகம் கண்டறிதல்" },
                        { en: "Fibonacci sequence", ta: "பிபொனாச்சி வரிசை" },
                        { en: "All of the above", ta: "மேலே உள்ள அனைத்தும்" }
                    ],
                    ans: 3
                },
                {
                    q: { en: "Recursion is mainly used for which type of problems?", ta: "மறுஆராய்ச்சி பொதுவாக எந்த வகை பிரச்சினைகளுக்கு பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Problems that can be broken into smaller sub-problems", ta: "சிறிய துணைப் பிரச்சினைகளாக பிரிக்கக்கூடிய பிரச்சினைகள்" },
                        { en: "Problems with loops", ta: "சுற்றல்கள் உள்ள பிரச்சினைகள்" },
                        { en: "Simple arithmetic", ta: "எளிய கணிதம்" },
                        { en: "None", ta: "எதுவுமில்லை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which search method is best for unsorted data?", ta: "வரிசைப்படுத்தப்படாத தரவுக்கு எது சிறந்த தேடல் முறையாகும்?" },
                    opts: [
                        { en: "Binary Search", ta: "இருமை தேடல்" },
                        { en: "Linear Search", ta: "நேரியல் தேடல்" },
                        { en: "Depth First Search", ta: "ஆழத் தேடல்" },
                        { en: "Breadth First Search", ta: "அகலம் தேடல்" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "What is the key requirement for binary search?", ta: "இருமை தேடலுக்கு முக்கிய தேவையாக என்ன?" },
                    opts: [
                        { en: "Array must be sorted", ta: "வரிசை வரிசைப்படுத்தப்பட்டிருக்க வேண்டும்" },
                        { en: "Array must be unsorted", ta: "வரிசை வரிசைப்படுத்தப்படாமல் இருக்க வேண்டும்" },
                        { en: "Array must have duplicates", ta: "வரிசையில் நகல்கள் இருக்க வேண்டும்" },
                        { en: "Array must be empty", ta: "வரிசை காலியாக இருக்க வேண்டும்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which recursive search is commonly used in trees?", ta: "மரங்களில் பொதுவாக பயன்படுத்தப்படும் மறுஆராய்ச்சி தேடல் எது?" },
                    opts: [
                        { en: "Binary Search", ta: "இருமை தேடல்" },
                        { en: "Depth First Search", ta: "ஆழத் தேடல்" },
                        { en: "Linear Search", ta: "நேரியல் தேடல்" },
                        { en: "Queue Search", ta: "கியூ தேடல்" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "In recursion, which component is essential to stop the recursive calls?", ta: "மறுஆராய்ச்சியில், recursive அழைப்புகளை நிறுத்த என்ன முக்கியமானது?" },
                    opts: [
                        { en: "Base case", ta: "அடிப்படை நிலை" },
                        { en: "Loop", ta: "சுற்றல்" },
                        { en: "Array", ta: "வரிசை" },
                        { en: "Stack", ta: "ஸ்டாக்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the main disadvantage of recursion?", ta: "மறுஆராய்ச்சியின் முக்கிய குறைபாடு என்ன?" },
                    opts: [
                        { en: "Consumes more memory", ta: "அதிக நினைவகம் பயன்படுத்தும்" },
                        { en: "Runs slower than loops", ta: "சுற்றல்களை விட மெதுவாக இயங்கும்" },
                        { en: "Hard to debug", ta: "பிழைதிருத்தம் கடினம்" },
                        { en: "All of the above", ta: "மேலே உள்ள அனைத்தும்" }
                    ],
                    ans: 3
                },
                {
                    q: { en: "Which data structure supports recursion?", ta: "மறுஆராய்ச்சியை ஆதரிக்கும் தரவுத்துறை எது?" },
                    opts: [
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Array", ta: "வரிசை" },
                        { en: "Linked List", ta: "இணைப்பட்ட பட்டியல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Binary search is efficient when the data is?", ta: "இருமை தேடல் திறமையாக செயல்படும் நிலை எது?" },
                    opts: [
                        { en: "Sorted", ta: "வரிசைப்படுத்தப்பட்டது" },
                        { en: "Unsorted", ta: "வரிசைப்படுத்தப்படாதது" },
                        { en: "Random", ta: "சீரற்றது" },
                        { en: "None", ta: "எதுவுமில்லை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "In linear search, if element is not found, what happens?", ta: "நேரியல் தேடலில் கூறு கிடைக்கவில்லை என்றால் என்ன நடக்கும்?" },
                    opts: [
                        { en: "Search stops immediately", ta: "தேடல் உடனே நிற்கும்" },
                        { en: "Search continues till end", ta: "தேடல் முடிவுவரை தொடரும்" },
                        { en: "Gives random output", ta: "சீரற்ற வெளியீடு தரும்" },
                        { en: "Program crashes", ta: "பிரோகிராம் சிதறும்" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "In recursion, each function call is stored in which memory area?", ta: "மறுஆராய்ச்சியில், ஒவ்வொரு செயல்பாடு அழைப்பு எந்த நினைவக பகுதியில் சேமிக்கப்படுகிறது?" },
                    opts: [
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Heap", ta: "ஹீப்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Array", ta: "வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which searching algorithm does NOT require the data to be sorted?", ta: "எந்த தேடல் அல்கொரிதம் தரவை வரிசைப்படுத்த தேவையில்லை?" },
                    opts: [
                        { en: "Binary Search", ta: "இருமை தேடல்" },
                        { en: "Linear Search", ta: "நேரியல் தேடல்" },
                        { en: "Interpolation Search", ta: "இடையீட்டு தேடல்" },
                        { en: "Exponential Search", ta: "வளர்சிதை தேடல்" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "What will happen if base condition is missing in recursion?", ta: "மறுஆராய்ச்சியில் அடிப்படை நிலை இல்லையெனில் என்ன நடக்கும்?" },
                    opts: [
                        { en: "Infinite recursion", ta: "முடிவில்லா மறுஆராய்ச்சி" },
                        { en: "Program stops", ta: "பிரோகிராம் நிற்கும்" },
                        { en: "Output will be 0", ta: "வெளியீடு 0 ஆகும்" },
                        { en: "No effect", ta: "எந்த விளைவும் இல்லை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of the following can be solved easily using recursion?", ta: "பின்வருவனில் எது மறுஆராய்ச்சியால் எளிதில் தீர்க்கப்படும்?" },
                    opts: [
                        { en: "Factorial", ta: "கோணிம்" },
                        { en: "Fibonacci", ta: "பிபொனாச்சி" },
                        { en: "Tower of Hanoi", ta: "ஹனோய் கோபுரம்" },
                        { en: "All of the above", ta: "மேலே உள்ள அனைத்தும்" }
                    ],
                    ans: 3
                },
                {
                    q: { en: "What is the best case time complexity of binary search?", ta: "இருமை தேடலின் சிறந்த நேர சிக்கல்நிலை என்ன?" },
                    opts: [
                        { en: "O(1)", ta: "O(1)" },
                        { en: "O(log n)", ta: "O(log n)" },
                        { en: "O(n)", ta: "O(n)" },
                        { en: "O(n²)", ta: "O(n²)" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which function is often used to demonstrate recursion?", ta: "மறுஆராய்ச்சியை விளக்க பொதுவாக எந்த செயல்பாடு பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Factorial", ta: "கோணிம்" },
                        { en: "Addition", ta: "கூட்டல்" },
                        { en: "Subtraction", ta: "கழித்தல்" },
                        { en: "Multiplication", ta: "பெருக்கல்" }
                    ],
                    ans: 0
                }
            ],
            // Stage 7: Sorting Basics (Medium-Hard)
            [{
                    q: { en: "Which sorting algorithm repeatedly swaps adjacent elements if they are in wrong order?", ta: "பிழையான வரிசையில் உள்ள அண்டை கூறுகளை மீண்டும் மாற்றும் அல்கொரிதம் எது?" },
                    opts: [
                        { en: "Bubble Sort", ta: "பப்பிள் வரிசை" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" },
                        { en: "Insertion Sort", ta: "இன்செர்ஷன் வரிசை" },
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which sorting algorithm divides the array into halves and merges sorted halves?", ta: "வரிசையை இரண்டு பகுதியாகப் பிரித்து, வரிசைப்படுத்தப்பட்ட பகுதிகளை இணைக்கும் அல்கொரிதம் எது?" },
                    opts: [
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Quick Sort", ta: "க்விக் வரிசை" },
                        { en: "Bubble Sort", ta: "பப்பிள் வரிசை" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the worst-case time complexity of Bubble Sort?", ta: "பப்பிள் வரிசையின் மிக மோசமான நேர சிக்கல்நிலை என்ன?" },
                    opts: [
                        { en: "O(n)", ta: "O(n)" },
                        { en: "O(n log n)", ta: "O(n log n)" },
                        { en: "O(n²)", ta: "O(n²)" },
                        { en: "O(log n)", ta: "O(log n)" }
                    ],
                    ans: 2
                },
                {
                    q: { en: "Which sorting algorithm selects the minimum element and places it at the beginning?", ta: "சிறந்த கூறைத் தேர்ந்தெடுத்து அதை தொடக்கத்தில் வைக்கும் அல்கொரிதம் எது?" },
                    opts: [
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" },
                        { en: "Insertion Sort", ta: "இன்செர்ஷன் வரிசை" },
                        { en: "Quick Sort", ta: "க்விக் வரிசை" },
                        { en: "Bubble Sort", ta: "பப்பிள் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which sorting algorithm builds the sorted array one element at a time?", ta: "ஒரே நேரத்தில் ஒரு கூறை வைத்து வரிசைப்படுத்தும் அல்கொரிதம் எது?" },
                    opts: [
                        { en: "Insertion Sort", ta: "இன்செர்ஷன் வரிசை" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" },
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Heap Sort", ta: "ஹீப் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Quick Sort uses which element as a pivot?", ta: "க்விக் வரிசை எந்த கூறை பிவோட் ஆக பயன்படுத்துகிறது?" },
                    opts: [
                        { en: "First element", ta: "முதல் கூறு" },
                        { en: "Last element", ta: "கடைசி கூறு" },
                        { en: "Any element", ta: "எந்த கூறும்" },
                        { en: "All elements", ta: "அனைத்து கூறுகள்" }
                    ],
                    ans: 2
                },
                {
                    q: { en: "Which sorting algorithm is stable?", ta: "எது நிலையான வரிசை அல்கொரிதம்?" },
                    opts: [
                        { en: "Bubble Sort", ta: "பப்பிள் வரிசை" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" },
                        { en: "Heap Sort", ta: "ஹீப் வரிசை" },
                        { en: "Quick Sort", ta: "க்விக் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Heap Sort is based on which data structure?", ta: "ஹீப் வரிசை எந்த தரவுத்துறையை அடிப்படையாகக் கொண்டு செய்யப்படுகிறது?" },
                    opts: [
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Heap", ta: "ஹீப்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Linked List", ta: "இணைப்பட்ட பட்டியல்" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "Which sorting is generally fastest for large arrays?", ta: "பெரிய வரிசைகளுக்கு பொதுவாக எது மிக வேகமாகும்?" },
                    opts: [
                        { en: "Bubble Sort", ta: "பப்பிள் வரிசை" },
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" },
                        { en: "Insertion Sort", ta: "இன்செர்ஷன் வரிசை" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "Which sorting algorithm has O(n log n) worst-case complexity?", ta: "எது O(n log n) மிக மோசமான நேர சிக்கல்நிலை கொண்ட வரிசை அல்கொரிதம்?" },
                    opts: [
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Bubble Sort", ta: "பப்பிள் வரிசை" },
                        { en: "Insertion Sort", ta: "இன்செர்ஷன் வரிசை" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which sorting algorithm uses the concept of a pivot element to partition the array?", ta: "பிவோட் கூறை அடிப்படையாகக் கொண்டு வரிசையைப் பிரிக்கும் அல்கொரிதம் எது?" },
                    opts: [
                        { en: "Quick Sort", ta: "க்விக் வரிசை" },
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Heap Sort", ta: "ஹீப் வரிசை" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which sorting algorithm is most efficient for small datasets?", ta: "சிறிய தரவுத் தொகுப்புகளுக்கு மிகவும் திறமையான வரிசை அல்கொரிதம் எது?" },
                    opts: [
                        { en: "Insertion Sort", ta: "இன்செர்ஷன் வரிசை" },
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Heap Sort", ta: "ஹீப் வரிசை" },
                        { en: "Quick Sort", ta: "க்விக் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which sorting algorithm works well when data is nearly sorted?", ta: "தரவு ஏற்கனவே வரிசைப்படுத்தப்பட்டதாக இருந்தால் எது சிறப்பாக செயல்படும்?" },
                    opts: [
                        { en: "Insertion Sort", ta: "இன்செர்ஷன் வரிசை" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" },
                        { en: "Quick Sort", ta: "க்விக் வரிசை" },
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which sorting algorithm is NOT based on comparisons?", ta: "ஒப்பீட்டில் அடிப்படையாக இல்லாத வரிசை அல்கொரிதம் எது?" },
                    opts: [
                        { en: "Radix Sort", ta: "ரேடிக்ஸ் வரிசை" },
                        { en: "Quick Sort", ta: "க்விக் வரிசை" },
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which sorting algorithm requires additional memory space?", ta: "கூடுதல் நினைவக இடம் தேவைப்படுவது எது?" },
                    opts: [
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Quick Sort", ta: "க்விக் வரிசை" },
                        { en: "Insertion Sort", ta: "இன்செர்ஷன் வரிசை" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "In Quick Sort, what happens if the pivot is always the smallest element?", ta: "க்விக் வரிசையில் பிவோட் எப்போதும் சிறிய கூறாக இருந்தால் என்ன நடக்கும்?" },
                    opts: [
                        { en: "Worst case occurs", ta: "மிக மோசமான நிலை ஏற்படும்" },
                        { en: "Best case occurs", ta: "சிறந்த நிலை ஏற்படும்" },
                        { en: "Average case occurs", ta: "சராசரி நிலை ஏற்படும்" },
                        { en: "No effect", ta: "விளைவு இல்லை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which sorting algorithm is considered in-place and stable?", ta: "இடத்திலேயே இயங்கக்கூடிய மற்றும் நிலையானதாகக் கருதப்படும் அல்கொரிதம் எது?" },
                    opts: [
                        { en: "Insertion Sort", ta: "இன்செர்ஷன் வரிசை" },
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Heap Sort", ta: "ஹீப் வரிசை" },
                        { en: "Quick Sort", ta: "க்விக் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which sorting algorithm can be implemented using recursion?", ta: "மறுஆராய்ச்சியைப் பயன்படுத்தி எது செயல்படுத்தப்படலாம்?" },
                    opts: [
                        { en: "Quick Sort", ta: "க்விக் வரிசை" },
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Both A and B", ta: "A மற்றும் B இரண்டும்" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" }
                    ],
                    ans: 2
                },
                {
                    q: { en: "Which sorting algorithm uses a tree-based structure internally?", ta: "உள் அமைப்பில் மர வடிவமைப்பைப் பயன்படுத்தும் வரிசை அல்கொரிதம் எது?" },
                    opts: [
                        { en: "Heap Sort", ta: "ஹீப் வரிசை" },
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Quick Sort", ta: "க்விக் வரிசை" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which sorting algorithm can achieve O(n) complexity in special cases?", ta: "சில விசேஷமான நிலைகளில் O(n) சிக்கல்நிலை அடையக்கூடிய வரிசை அல்கொரிதம் எது?" },
                    opts: [
                        { en: "Counting Sort", ta: "கவுண்டிங் வரிசை" },
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Quick Sort", ta: "க்விக் வரிசை" },
                        { en: "Selection Sort", ta: "சிலெக்ஷன் வரிசை" }
                    ],
                    ans: 0
                }
            ],
            // Stage 8: Trees & Traversals (Hard)
            [{
                    q: { en: "Which tree traversal visits root first, then left, then right?", ta: "எந்த மர சுற்றும் முறையில் முதலில் மூலக்கூறு, பிறகு இடது, பிறகு வலது அணுகப்படுகிறது?" },
                    opts: [
                        { en: "Pre-order", ta: "முன்னணித் தொடர்" },
                        { en: "In-order", ta: "இணை தொடர்ச்சி" },
                        { en: "Post-order", ta: "பின்னணி தொடர்" },
                        { en: "Level-order", ta: "மட்டத் தொடர்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which traversal of a BST gives elements in sorted order?", ta: "BST இன் எந்த சுற்றல் கூறுகளை வரிசைப்படுத்தப்பட்ட வரிசையில் வழங்குகிறது?" },
                    opts: [
                        { en: "In-order", ta: "இணை தொடர்ச்சி" },
                        { en: "Pre-order", ta: "முன்னணித் தொடர்" },
                        { en: "Post-order", ta: "பின்னணி தொடர்" },
                        { en: "Level-order", ta: "மட்டத் தொடர்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the height of a tree with only one node?", ta: "ஒரே மூலக்கூறு கொண்ட மரத்தின் உயரம் எவ்வளவு?" },
                    opts: [
                        { en: "0", ta: "0" },
                        { en: "1", ta: "1" },
                        { en: "Depends on type", ta: "வகையின் அடிப்படையில்" },
                        { en: "Undefined", ta: "வரையறையற்றது" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "Which traversal visits nodes level by level?", ta: "எந்த சுற்றல் நிலை அடுக்கு வாரியாக கட்டங்களை அணுகுகிறது?" },
                    opts: [
                        { en: "Level-order", ta: "மட்டத் தொடர்" },
                        { en: "In-order", ta: "இணை தொடர்ச்சி" },
                        { en: "Pre-order", ta: "முன்னணித் தொடர்" },
                        { en: "Post-order", ta: "பின்னணி தொடர்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which data structure is used for level-order traversal?", ta: "நிலை அடுக்கு சுற்றலுக்கு எந்த தரவுத்துறை பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Heap", ta: "ஹீப்" },
                        { en: "Array", ta: "வரிசை" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "Post-order traversal is commonly used to:", ta: "பின்னணி சுற்றல் பொதுவாக எதற்காக பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Delete a tree", ta: "மரத்தை நீக்க" },
                        { en: "Insert nodes", ta: "கூற்றுகளைச் சேர்க்க" },
                        { en: "Print root first", ta: "மூலக்கூறு முதலில் அச்சிட" },
                        { en: "Count nodes", ta: "கூற்றுகளை எண்ண" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "In a binary tree, maximum nodes at level l is?", ta: "ஒரு இருமை மரத்தில், நிலை l இல் அதிகபட்ச கூற்றுகள் எவ்வளவு?" },
                    opts: [
                        { en: "2^l", ta: "2^l" },
                        { en: "l^2", ta: "l^2" },
                        { en: "l+1", ta: "l+1" },
                        { en: "2*l", ta: "2*l" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which traversal is useful for expression tree evaluation?", ta: "எதிர்வினை மர மதிப்பீட்டுக்கு எது பயனுள்ளதாகும்?" },
                    opts: [
                        { en: "Post-order", ta: "பின்னணி தொடர்" },
                        { en: "Pre-order", ta: "முன்னணித் தொடர்" },
                        { en: "In-order", ta: "இணை தொடர்ச்சி" },
                        { en: "Level-order", ta: "மட்டத் தொடர்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Height of a balanced binary tree with n nodes is approximately?", ta: "n கூறுகளுடன் சமநிலை இருமை மரத்தின் உயரம் சுமார்?" },
                    opts: [
                        { en: "O(log n)", ta: "O(log n)" },
                        { en: "O(n)", ta: "O(n)" },
                        { en: "O(n²)", ta: "O(n²)" },
                        { en: "O(1)", ta: "O(1)" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which tree traversal visits root first, then left, then right?", ta: "எந்த மர சுற்றும் முறையில் முதலில் மூலக்கூறு, பிறகு இடது, பிறகு வலது அணுகப்படுகிறது?" },
                    opts: [
                        { en: "Pre-order", ta: "முன்னணித் தொடர்" },
                        { en: "In-order", ta: "இணை தொடர்ச்சி" },
                        { en: "Post-order", ta: "பின்னணி தொடர்" },
                        { en: "Level-order", ta: "மட்டத் தொடர்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which traversal of a BST gives elements in sorted order?", ta: "BST இன் எந்த சுற்றல் கூறுகளை வரிசைப்படுத்தப்பட்ட வரிசையில் வழங்குகிறது?" },
                    opts: [
                        { en: "In-order", ta: "இணை தொடர்ச்சி" },
                        { en: "Pre-order", ta: "முன்னணித் தொடர்" },
                        { en: "Post-order", ta: "பின்னணி தொடர்" },
                        { en: "Level-order", ta: "மட்டத் தொடர்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the height of a tree with only one node?", ta: "ஒரே மூலக்கூறு கொண்ட மரத்தின் உயரம் எவ்வளவு?" },
                    opts: [
                        { en: "0", ta: "0" },
                        { en: "1", ta: "1" },
                        { en: "Depends on type", ta: "வகையின் அடிப்படையில்" },
                        { en: "Undefined", ta: "வரையறையற்றது" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "Which traversal visits nodes level by level?", ta: "எந்த சுற்றல் நிலை அடுக்கு வாரியாக கட்டங்களை அணுகுகிறது?" },
                    opts: [
                        { en: "Level-order", ta: "மட்டத் தொடர்" },
                        { en: "In-order", ta: "இணை தொடர்ச்சி" },
                        { en: "Pre-order", ta: "முன்னணித் தொடர்" },
                        { en: "Post-order", ta: "பின்னணி தொடர்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which data structure is used for level-order traversal?", ta: "நிலை அடுக்கு சுற்றலுக்கு எந்த தரவுத்துறை பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Stack", ta: "ஸ்டாக்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Heap", ta: "ஹீப்" },
                        { en: "Array", ta: "வரிசை" }
                    ],
                    ans: 1
                },
                {
                    q: { en: "Post-order traversal is commonly used to:", ta: "பின்னணி சுற்றல் பொதுவாக எதற்காக பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Delete a tree", ta: "மரத்தை நீக்க" },
                        { en: "Insert nodes", ta: "கூற்றுகளைச் சேர்க்க" },
                        { en: "Print root first", ta: "மூலக்கூறு முதலில் அச்சிட" },
                        { en: "Count nodes", ta: "கூற்றுகளை எண்ண" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "In a binary tree, maximum nodes at level l is?", ta: "ஒரு இருமை மரத்தில், நிலை l இல் அதிகபட்ச கூற்றுகள் எவ்வளவு?" },
                    opts: [
                        { en: "2^l", ta: "2^l" },
                        { en: "l^2", ta: "l^2" },
                        { en: "l+1", ta: "l+1" },
                        { en: "2*l", ta: "2*l" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which traversal is useful for expression tree evaluation?", ta: "எதிர்வினை மர மதிப்பீட்டுக்கு எது பயனுள்ளதாகும்?" },
                    opts: [
                        { en: "Post-order", ta: "பின்னணி தொடர்" },
                        { en: "Pre-order", ta: "முன்னணித் தொடர்" },
                        { en: "In-order", ta: "இணை தொடர்ச்சி" },
                        { en: "Level-order", ta: "மட்டத் தொடர்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Height of a balanced binary tree with n nodes is approximately?", ta: "n கூறுகளுடன் சமநிலை இருமை மரத்தின் உயரம் சுமார்?" },
                    opts: [
                        { en: "O(log n)", ta: "O(log n)" },
                        { en: "O(n)", ta: "O(n)" },
                        { en: "O(n²)", ta: "O(n²)" },
                        { en: "O(1)", ta: "O(1)" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "In a full binary tree, number of leaf nodes is always:", ta: "முழு இருமை மரத்தில், இலைக்கூறுகளின் எண்ணிக்கை எப்போதும்:" },
                    opts: [
                        { en: "(n + 1) / 2", ta: "(n + 1) / 2" },
                        { en: "n / 2", ta: "n / 2" },
                        { en: "n", ta: "n" },
                        { en: "n - 1", ta: "n - 1" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which traversal can be used to reconstruct a tree uniquely with another traversal?", ta: "மற்றொரு சுற்றலுடன் சேர்த்து ஒரு மரத்தை தனித்தனியாக மீண்டும் உருவாக்க எது பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "In-order", ta: "இணை தொடர்ச்சி" },
                        { en: "Pre-order", ta: "முன்னணித் தொடர்" },
                        { en: "Post-order", ta: "பின்னணி தொடர்" },
                        { en: "Level-order", ta: "மட்டத் தொடர்" }
                    ],
                    ans: 0
                }
            ],
            // Stage 9: Advanced Recursion & DP basics (Very Hard)
            [{
                    q: { en: "What is the time complexity of Fibonacci recursive solution without memoization?", ta: "மெமோயைசெஷன் இல்லாமல் Fibonacci மறுஆராய்ச்சி தீர்வின் நேர சிக்கல்நிலை என்ன?" },
                    opts: [
                        { en: "O(2^n)", ta: "O(2^n)" },
                        { en: "O(n)", ta: "O(n)" },
                        { en: "O(n^2)", ta: "O(n^2)" },
                        { en: "O(log n)", ta: "O(log n)" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Dynamic Programming is mainly used to:", ta: "டயனமிக் புரோகிராமிங் பெரும்பாலும் எதற்காக பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Optimize recursive solutions", ta: "மறுஆராய்ச்சி தீர்வுகளை மேம்படுத்த" },
                        { en: "Sort arrays", ta: "வரிசைகளை வரிசைப்படுத்த" },
                        { en: "Traverse graphs", ta: "கிராஃப்களை சுற்று" },
                        { en: "Allocate memory", ta: "நினைவகத்தை ஒதுக்க" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which property must a problem have for DP to be applicable?", ta: "DP பயன்படுத்தப்பட, ஒரு பிரச்சினைக்கு எந்த பண்பு இருக்க வேண்டும்?" },
                    opts: [
                        { en: "Overlapping subproblems", ta: "மீண்டும் வரும் துணைப் பிரச்சினைகள்" },
                        { en: "Sorting requirement", ta: "வரிசை தேவை" },
                        { en: "Binary search property", ta: "இருமை தேடல் பண்பு" },
                        { en: "Greedy choice", ta: "மிகச்சிறந்த தேர்வு" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Memoization is:", ta: "மெமோயைசெஷன் என்பது:" },
                    opts: [
                        { en: "Caching subproblem results", ta: "துணைப் பிரச்சினை முடிவுகளை சேமித்தல்" },
                        { en: "Sorting data", ta: "தரவை வரிசைப்படுத்தல்" },
                        { en: "Recursive call stack", ta: "மறுஆராய்ச்சி கால் ஸ்டாக்" },
                        { en: "Dynamic memory allocation", ta: "டயனமிக் நினைவக ஒதுக்கீடு" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which DP approach solves smaller subproblems first?", ta: "சிறிய துணைப் பிரச்சினைகளை முதலில் தீர்க்கும் DP அணுகுமுறை எது?" },
                    opts: [
                        { en: "Bottom-up", ta: "கீழிருந்து மேல்" },
                        { en: "Top-down", ta: "மேலிருந்து கீழ்" },
                        { en: "Greedy", ta: "மிகச்சிறந்த" },
                        { en: "Divide and Conquer", ta: "பிரித்து வெற்றி" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which DP approach uses recursion with memoization?", ta: "மெமோயைசெஷன் கொண்ட மறுஆராய்ச்சியை பயன்படுத்தும் DP அணுகுமுறை எது?" },
                    opts: [
                        { en: "Top-down", ta: "மேலிருந்து கீழ்" },
                        { en: "Bottom-up", ta: "கீழிருந்து மேல்" },
                        { en: "Greedy", ta: "மிகச்சிறந்த" },
                        { en: "Iterative search", ta: "மீண்டும் தேடல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "In DP, what is a state?", ta: "DP இல், ஒரு நிலை என்பது என்ன?" },
                    opts: [
                        { en: "A subproblem configuration", ta: "ஒரு துணைப் பிரச்சினை அமைப்பு" },
                        { en: "A global variable", ta: "ஒரு உலக மாறி" },
                        { en: "A function call", ta: "ஒரு செயல்பாட்டு அழைப்பு" },
                        { en: "A sorted array", ta: "ஒரு வரிசைப்படுத்தப்பட்ட வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Longest Common Subsequence (LCS) can be solved using:", ta: "Longest Common Subsequence (LCS) எப்படி தீர்க்கப்படுகிறது?" },
                    opts: [
                        { en: "Dynamic Programming", ta: "டயனமிக் புரோகிராமிங்" },
                        { en: "Greedy Algorithm", ta: "மிகச்சிறந்த அல்கொரிதம்" },
                        { en: "Binary Search", ta: "இருமை தேடல்" },
                        { en: "Stack", ta: "ஸ்டாக்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which DP problem type is Fibonacci sequence?", ta: "Fibonacci வரிசை எத்தகைய DP பிரச்சினை?" },
                    opts: [
                        { en: "1D DP", ta: "1D DP" },
                        { en: "2D DP", ta: "2D DP" },
                        { en: "Graph DP", ta: "கிராஃப் DP" },
                        { en: "Matrix DP", ta: "மாட்ரிக்ஸ் DP" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which problem can be solved efficiently using dynamic programming?", ta: "எந்த பிரச்சினை டயனமிக் புரோகிராமிங் மூலம் திறமையாக தீர்க்கப்படலாம்?" },
                    opts: [
                        { en: "Knapsack problem", ta: "நாப்சாக் பிரச்சினை" },
                        { en: "Linear Search", ta: "நேரியல் தேடல்" },
                        { en: "Binary Search", ta: "இருமை தேடல்" },
                        { en: "Bubble Sort", ta: "பப்பிள் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the key difference between recursion and dynamic programming?", ta: "மறுஆராய்ச்சி மற்றும் டயனமிக் புரோகிராமிங் இடையேயான முக்கிய வேறுபாடு என்ன?" },
                    opts: [
                        { en: "DP stores subproblem results", ta: "DP துணைப் பிரச்சினை முடிவுகளை சேமிக்கிறது" },
                        { en: "Recursion uses loops", ta: "மறுஆராய்ச்சி சுற்றல்களைப் பயன்படுத்துகிறது" },
                        { en: "DP doesn’t use recursion", ta: "DP மறுஆராய்ச்சியைப் பயன்படுத்தாது" },
                        { en: "No difference", ta: "வேறுபாடு இல்லை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of these problems is NOT solved using DP?", ta: "பின்வருவனில் எது DP மூலம் தீர்க்கப்படாது?" },
                    opts: [
                        { en: "Tower of Hanoi", ta: "ஹனோய் கோபுரம்" },
                        { en: "0/1 Knapsack", ta: "0/1 நாப்சாக்" },
                        { en: "Longest Common Subsequence", ta: "Longest Common Subsequence" },
                        { en: "Matrix Chain Multiplication", ta: "மாட்ரிக்ஸ் சங்கிலி பெருக்கல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Overlapping subproblems and optimal substructure are properties of?", ta: "மீண்டும் வரும் துணைப் பிரச்சினைகள் மற்றும் சிறந்த துணை அமைப்பு எதற்கான பண்புகள்?" },
                    opts: [
                        { en: "Dynamic Programming", ta: "டயனமிக் புரோகிராமிங்" },
                        { en: "Recursion", ta: "மறுஆராய்ச்சி" },
                        { en: "Greedy Algorithms", ta: "மிகச்சிறந்த அல்கொரிதங்கள்" },
                        { en: "Sorting", ta: "வரிசைப்படுத்தல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of the following is a top-down DP approach?", ta: "பின்வருவனில் எது மேலிருந்து கீழ் DP அணுகுமுறை?" },
                    opts: [
                        { en: "Memoization", ta: "மெமோயைசெஷன்" },
                        { en: "Tabulation", ta: "டேபுலேஷன்" },
                        { en: "Greedy", ta: "மிகச்சிறந்த" },
                        { en: "Divide and Conquer", ta: "பிரித்து வெற்றி" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "In DP, tabulation method uses:", ta: "DP இல், டேபுலேஷன் முறை எதை பயன்படுத்துகிறது?" },
                    opts: [
                        { en: "Iterative loops", ta: "மீண்டும் வரும் சுற்றல்கள்" },
                        { en: "Recursion", ta: "மறுஆராய்ச்சி" },
                        { en: "Greedy selection", ta: "மிகச்சிறந்த தேர்வு" },
                        { en: "Random choice", ta: "சீரற்ற தேர்வு" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the main advantage of dynamic programming over recursion?", ta: "மறுஆராய்ச்சியை விட டயனமிக் புரோகிராமிங்கின் முக்கிய நன்மை என்ன?" },
                    opts: [
                        { en: "Avoids repeated computations", ta: "மீண்டும் கணக்கீடுகளைத் தவிர்க்கிறது" },
                        { en: "Uses more memory", ta: "அதிக நினைவகத்தைப் பயன்படுத்துகிறது" },
                        { en: "Slower than recursion", ta: "மறுஆராய்ச்சியை விட மந்தமானது" },
                        { en: "Less accurate", ta: "குறைவான துல்லியம்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which of the following problems is typically solved using DP?", ta: "பின்வருவனில் எது பொதுவாக DP பயன்படுத்தி தீர்க்கப்படுகிறது?" },
                    opts: [
                        { en: "Floyd-Warshall algorithm", ta: "ப்ளாய்ட்-வார்ஷால் அல்கொரிதம்" },
                        { en: "Binary Search", ta: "இருமை தேடல்" },
                        { en: "Merge Sort", ta: "மெர்ஜ் வரிசை" },
                        { en: "Quick Sort", ta: "க்விக் வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "The minimum number of coins to make a value is an example of:", ta: "ஒரு மதிப்பை உருவாக்க குறைந்தபட்ச நாணயங்களின் எண்ணிக்கை எந்த உதாரணமாகும்?" },
                    opts: [
                        { en: "Dynamic Programming", ta: "டயனமிக் புரோகிராமிங்" },
                        { en: "Recursion only", ta: "மறுஆராய்ச்சி மட்டும்" },
                        { en: "Greedy Algorithm", ta: "மிகச்சிறந்த அல்கொரிதம்" },
                        { en: "Sorting Algorithm", ta: "வரிசை அல்கொரிதம்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the time complexity of the tabulation approach for Fibonacci?", ta: "Fibonacci க்கான டேபுலேஷன் முறையின் நேர சிக்கல்நிலை என்ன?" },
                    opts: [
                        { en: "O(n)", ta: "O(n)" },
                        { en: "O(2^n)", ta: "O(2^n)" },
                        { en: "O(n log n)", ta: "O(n log n)" },
                        { en: "O(log n)", ta: "O(log n)" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which algorithm design technique is the base of dynamic programming?", ta: "டயனமிக் புரோகிராமிங்கின் அடிப்படை அல்கொரிதம் வடிவமைப்பு தொழில்நுட்பம் எது?" },
                    opts: [
                        { en: "Divide and Conquer", ta: "பிரித்து வெற்றி" },
                        { en: "Greedy", ta: "மிகச்சிறந்த" },
                        { en: "Backtracking", ta: "பின்தொடர்தல்" },
                        { en: "Branch and Bound", ta: "கிளை மற்றும் எல்லை" }
                    ],
                    ans: 0
                }
            ],
            // Stage 10: Advanced Graphs & DP (Extreme Hard)
            [{
                    q: { en: "Which algorithm finds shortest paths from a single source in a weighted graph?", ta: "எந்த அல்கொரிதம் எடைப்பட்ட கிராஃப்பில் ஒரு மூலக்கூறிலிருந்து குறைந்த தூர பாதைகளை கண்டுபிடிக்கிறது?" },
                    opts: [
                        { en: "Dijkstra", ta: "Dijkstra" },
                        { en: "DFS", ta: "DFS" },
                        { en: "BFS", ta: "BFS" },
                        { en: "Prim", ta: "Prim" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Bellman-Ford algorithm can handle graphs with:", ta: "Bellman-Ford அல்கொரிதம் எதனை கையாள முடியும்?" },
                    opts: [
                        { en: "Negative edge weights", ta: "எதிர்மறை விளிம்பு எடைகள்" },
                        { en: "Only positive weights", ta: "முழுமையாக நேர்மறை எடைகள்" },
                        { en: "Only unweighted graphs", ta: "எடை இல்லா கிராஃப்புகள்" },
                        { en: "Only trees", ta: "மரம் மட்டுமே" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Topological sort is possible only for:", ta: "Topological வரிசை எப்போது மட்டுமே சாத்தியம்?" },
                    opts: [
                        { en: "Directed Acyclic Graph (DAG)", ta: "திசைமறைந்த வளைந்தமற்ற கிராஃப்" },
                        { en: "Any graph", ta: "எந்த கிராஃப்பும்" },
                        { en: "Undirected graph", ta: "திசையற்ற கிராஃப்" },
                        { en: "Tree only", ta: "மரம் மட்டும்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which algorithm finds Minimum Spanning Tree (MST)?", ta: "எந்த அல்கொரிதம் குறைந்தபட்ச விரிவாக்க மரத்தை (MST) கண்டுபிடிக்கிறது?" },
                    opts: [
                        { en: "Kruskal", ta: "Kruskal" },
                        { en: "DFS", ta: "DFS" },
                        { en: "BFS", ta: "BFS" },
                        { en: "Floyd-Warshall", ta: "Floyd-Warshall" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Floyd-Warshall algorithm is used for:", ta: "Floyd-Warshall அல்கொரிதம் எதற்காக பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "All pairs shortest paths", ta: "எல்லா ஜோடி குறைந்த பாதைகள்" },
                        { en: "Single source shortest path", ta: "ஒரே மூலக்கூறு குறைந்த பாதை" },
                        { en: "MST", ta: "MST" },
                        { en: "Topological sort", ta: "Topological வரிசை" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "In DP on graphs, what is usually memoized?", ta: "கிராஃப்புகளில் DP இல் பொதுவாக எதை மெமோயைஸ் செய்கிறது?" },
                    opts: [
                        { en: "Subproblem results for nodes/paths", ta: "கூறுகள்/பாதைகளுக்கான துணைப் பிரச்சினை முடிவுகள்" },
                        { en: "All edges", ta: "எல்லா விளிம்புகளும்" },
                        { en: "Only source node", ta: "மூலக்கூறு மட்டும்" },
                        { en: "Graph adjacency list", ta: "கிராஃப் இணைப்பட்ட பட்டியல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which algorithm detects cycles in a directed graph?", ta: "திசைமறைந்த கிராஃப்பில் சுழற்சிகளை கண்டறிய எந்த அல்கொரிதம் பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "DFS with recursion stack", ta: "மறுஆராய்ச்சி ஸ்டாக்குடன் DFS" },
                        { en: "BFS", ta: "BFS" },
                        { en: "Dijkstra", ta: "Dijkstra" },
                        { en: "Prim", ta: "Prim" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which DP problem is solved on a grid for maximum sum path?", ta: "அதிகபட்ச சுமை பாதை கொண்ட கிரிட் DP பிரச்சினை எது?" },
                    opts: [
                        { en: "Grid DP", ta: "கிரிட் DP" },
                        { en: "Fibonacci DP", ta: "Fibonacci DP" },
                        { en: "Graph MST", ta: "கிராஃப் MST" },
                        { en: "Topological DP", ta: "Topological DP" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "DAG + DP can be used to find:", ta: "DAG + DP மூலம் எதை கண்டுபிடிக்கலாம்?" },
                    opts: [
                        { en: "Longest path in DAG", ta: "DAG இல் நீண்ட பாதை" },
                        { en: "Shortest path in cyclic graph", ta: "சுழற்சி கிராஃப்பில் குறைந்த பாதை" },
                        { en: "MST", ta: "MST" },
                        { en: "Topological sort only", ta: "Topological வரிசை மட்டும்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the main idea behind Dijkstra’s algorithm?", ta: "Dijkstra அல்கொரிதத்தின் முக்கிய யோசனை என்ன?" },
                    opts: [
                        { en: "Greedy approach using minimum distance", ta: "குறைந்த தூரத்தைப் பயன்படுத்தும் மிகச்சிறந்த அணுகுமுறை" },
                        { en: "Divide and Conquer", ta: "பிரித்து வெற்றி" },
                        { en: "Dynamic Programming", ta: "டயனமிக் புரோகிராமிங்" },
                        { en: "Backtracking", ta: "பின்திருப்பு" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the time complexity of Dijkstra’s algorithm using a priority queue?", ta: "முன்னுரிமைக் கியூவைப் பயன்படுத்தும் Dijkstra அல்கொரிதத்தின் நேர சிக்கல் நிலை என்ன?" },
                    opts: [
                        { en: "O((V + E) log V)", ta: "O((V + E) log V)" },
                        { en: "O(V^2)", ta: "O(V^2)" },
                        { en: "O(E log E)", ta: "O(E log E)" },
                        { en: "O(VE)", ta: "O(VE)" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which algorithm is used for finding strongly connected components (SCC)?", ta: "மிகவும் இணைந்த கூறுகளை (SCC) கண்டறிய எந்த அல்கொரிதம் பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Kosaraju’s algorithm", ta: "Kosaraju அல்கொரிதம்" },
                        { en: "Kruskal’s algorithm", ta: "Kruskal அல்கொரிதம்" },
                        { en: "Prim’s algorithm", ta: "Prim அல்கொரிதம்" },
                        { en: "Bellman-Ford", ta: "Bellman-Ford" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which algorithm uses relaxation repeatedly?", ta: "மீண்டும் மீண்டும் தளர்த்தலை (relaxation) பயன்படுத்தும் அல்கொரிதம் எது?" },
                    opts: [
                        { en: "Bellman-Ford", ta: "Bellman-Ford" },
                        { en: "DFS", ta: "DFS" },
                        { en: "Kruskal", ta: "Kruskal" },
                        { en: "Floyd-Warshall", ta: "Floyd-Warshall" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Floyd-Warshall algorithm works on:", ta: "Floyd-Warshall அல்கொரிதம் எந்த அமைப்பில் செயல்படுகிறது?" },
                    opts: [
                        { en: "Adjacency matrix", ta: "இணைப்பட்ட மாட்ரிக்ஸ்" },
                        { en: "Adjacency list", ta: "இணைப்பட்ட பட்டியல்" },
                        { en: "Queue", ta: "கியூ" },
                        { en: "Stack", ta: "ஸ்டாக்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What does the DP table store in Floyd-Warshall algorithm?", ta: "Floyd-Warshall அல்கொரிதத்தில் DP அட்டவணை என்ன சேமிக்கிறது?" },
                    opts: [
                        { en: "Shortest distance between every pair of nodes", ta: "ஒவ்வொரு கூற்றுகளின் ஜோடிகளுக்குமான குறைந்த தூரம்" },
                        { en: "Number of edges", ta: "விளிம்புகளின் எண்ணிக்கை" },
                        { en: "Path count", ta: "பாதைகளின் எண்ணிக்கை" },
                        { en: "Visited nodes", ta: "பார்வையிட்ட கூறுகள்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which algorithm can detect negative weight cycles?", ta: "எதிர்மறை எடை சுழற்சிகளை கண்டறிய எந்த அல்கொரிதம் பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Bellman-Ford", ta: "Bellman-Ford" },
                        { en: "Dijkstra", ta: "Dijkstra" },
                        { en: "Prim", ta: "Prim" },
                        { en: "Kruskal", ta: "Kruskal" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "In graph DP, what does topological ordering help with?", ta: "கிராஃப் DP இல் Topological வரிசை எதற்கு உதவுகிறது?" },
                    opts: [
                        { en: "Processing nodes in dependency order", ta: "சார்பு வரிசையில் கூறுகளை செயலாக்குதல்" },
                        { en: "Random node traversal", ta: "சீரற்ற கூறு சுற்றல்" },
                        { en: "Cycle detection", ta: "சுழற்சி கண்டறிதல்" },
                        { en: "Sorting nodes by weight", ta: "எடையின் அடிப்படையில் கூறுகளை வரிசைப்படுத்துதல்" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Which algorithm is used in shortest path problems with non-negative weights?", ta: "எதிர்மறை அல்லாத எடைகளுடன் குறைந்த பாதை பிரச்சினைகளில் எந்த அல்கொரிதம் பயன்படுத்தப்படுகிறது?" },
                    opts: [
                        { en: "Dijkstra", ta: "Dijkstra" },
                        { en: "Bellman-Ford", ta: "Bellman-Ford" },
                        { en: "Floyd-Warshall", ta: "Floyd-Warshall" },
                        { en: "Prim", ta: "Prim" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "Dynamic Programming on graphs is useful when:", ta: "கிராஃப்புகளில் டயனமிக் புரோகிராமிங் எப்போது பயனுள்ளது?" },
                    opts: [
                        { en: "Graph is a DAG", ta: "கிராஃப் ஒரு DAG ஆக இருக்கும் போது" },
                        { en: "Graph has cycles", ta: "கிராஃப்பில் சுழற்சிகள் உள்ளபோது" },
                        { en: "Graph is disconnected", ta: "கிராஃப் இணைக்கப்படாதது" },
                        { en: "Graph is tree only", ta: "கிராஃப் மரமாக மட்டுமே இருக்கும் போது" }
                    ],
                    ans: 0
                },
                {
                    q: { en: "What is the key difference between Dijkstra and Bellman-Ford?", ta: "Dijkstra மற்றும் Bellman-Ford இடையிலான முக்கிய வேறுபாடு என்ன?" },
                    opts: [
                        { en: "Bellman-Ford handles negative weights", ta: "Bellman-Ford எதிர்மறை எடைகளை கையாள முடியும்" },
                        { en: "Dijkstra handles negative weights", ta: "Dijkstra எதிர்மறை எடைகளை கையாளும்" },
                        { en: "Both same", ta: "இரண்டும் ஒன்றே" },
                        { en: "Bellman-Ford is faster", ta: "Bellman-Ford வேகமானது" }
                    ],
                    ans: 0
                }

            ],

        ];

        // pick stage or fallback dummy
        const selectedStage = stagesQuestions[stageIndex] || [];
        const q = [];
        for (let i = 0; i < QUESTIONS_PER_STAGE; i++) {
            const data = selectedStage[i % selectedStage.length] || {
                q: { en: `Placeholder question ${i + 1}`, ta: `நிலையிடல் கேள்வி ${i + 1}` },
                opts: [
                    { en: "A", ta: "அ" },
                    { en: "B", ta: "ஆ" },
                    { en: "C", ta: "இ" },
                    { en: "D", ta: "ஈ" },
                ],
                ans: 0,
            };
            q.push({
                id: `${stageIndex + 1}-${i + 1}`,
                text: data.q,
                options: data.opts,
                answerIndex: data.ans,
            });
        }
        return q;
    }


    // ---------- UTIL: DOM helpers ----------
    function showSection(sectionEl) {
        [loginSection, stageMapSection, quizSection, resultsSection].forEach((s) => s.classList.remove("active"));
        sectionEl.classList.add("active");
    }

    function setLanguage(lang) {
        STATE.lang = lang === "ta" ? "ta" : "en";
        // update static texts with data-en/data-ta
        document.querySelectorAll("[data-en]").forEach((el) => {
            const en = el.getAttribute("data-en");
            const ta = el.getAttribute("data-ta");
            if (STATE.lang === "ta" && ta) el.textContent = ta;
            else if (en) el.textContent = en;
        });
        // update language toggle buttons label
        const other = STATE.lang === "ta" ? "English" : "தமிழ்";
        if (langToggle) langToggle.textContent = STATE.lang === "ta" ? "🌐 English" : "🌐 தமிழ்";
        if (langToggleQuiz) langToggleQuiz.textContent = STATE.lang === "ta" ? "🌐 English" : "🌐 தமிழ்";

        // re-render question & options if in quiz
        if (quizSection.classList.contains("active")) {
            renderCurrentQuestion();
            updateScoreDisplays();
        }
        // update stage map names
        renderStageMap();
        saveState();
    }

    // ---------- STAGE MAP ----------
    function renderStageMap() {
        stageMapContainer.innerHTML = "";
        ensureQuestionsData();
        const stages = window.QUESTIONS_DATA.stages;

        for (let i = 0; i < TOTAL_STAGES; i++) {
            const stageData = stages[i] || { id: i + 1, name: { en: `Stage ${i + 1}`, ta: `நிலை ${i + 1}` }, questions: [] };
            const s = STATE.stages[i] || { completed: false, score: 0 };
            const card = document.createElement("div");
            card.classList.add("stage-card");
            if (s.completed) card.classList.add("completed");
            else if (i === STATE.currentStageIndex) card.classList.add("current");
            else if (i > STATE.currentStageIndex) card.classList.add("locked");

            // clickable only if unlocked
            if (i <= STATE.currentStageIndex) {
                card.addEventListener("click", () => startStage(i));
            } else {
                card.classList.add("locked");
            }

            const stageNum = document.createElement("div");
            stageNum.className = "stage-number";
            stageNum.textContent = `#${i + 1}`;

            const stageName = document.createElement("div");
            stageName.className = "stage-name";
            stageName.textContent = stageData.name[STATE.lang] || stageData.name.en || `Stage ${i + 1}`;

            const stageDesc = document.createElement("div");
            stageDesc.className = "stage-desc";
            const topicShort = getStageTopic(i);
            stageDesc.textContent = topicShort[STATE.lang] || topicShort.en;

            const stageScore = document.createElement("div");
            stageScore.className = "stage-score";
            stageScore.textContent = `⭐ ${s.score || 0}`;

            if (i > STATE.currentStageIndex) {
                const lock = document.createElement("div");
                lock.className = "lock-icon";
                lock.textContent = "🔒";
                card.appendChild(lock);
            }

            card.appendChild(stageNum);
            card.appendChild(stageName);
            card.appendChild(stageDesc);
            card.appendChild(stageScore);

            stageMapContainer.appendChild(card);
        }

        // update header displays
        usernameDisplay.textContent = STATE.username || "";
        totalScoreDisplay.textContent = STATE.totalScore || 0;
    }

    function getStageTopic(i) {
        // mapping to the topics requested
        const topics = [
            { en: "Arrays & Strings (Very Easy)", ta: "வரிசைகள் & சரங்கள் (மிக எளிது)" },
            { en: "Loops, Functions, Simple Math (Easy)", ta: "லூப்ஸ், செயல்கள், எளிய கணிதம் (எளிது)" },
            { en: "Array & String Ops (Easy)", ta: "வரிசை & சரம் செயல்கள் (எளிது)" },
            { en: "Stacks, Queues, Linked Lists (Medium)", ta: "ஸ்டாக்ஸ், கியூஸ், இணைப்பட்ட பட்டிகள் (மிதம்)" },
            { en: "Recursion & Searching (Medium)", ta: "மறுஆராய்ச்சி & தேடல் (மிதம்)" },
            { en: "Sorting Basics (Medium-Hard)", ta: "அகரவரிசை அடிப்படை (மிதம்-கடினம்)" },
            { en: "Trees & Traversals (Hard)", ta: "மரங்கள் & சுற்றிகள் (கடினம்)" },
            { en: "Graphs, BFS/DFS (Hard)", ta: "గ్రాఫ్స్, BFS/DFS (கடினம்)" },
            { en: "Advanced Recursion, DP basics (Very Hard)", ta: "மேம்பட்ட மறுஆராய்ச்சி, DP அடிப்படை (மிக கடினம்)" },
            { en: "Advanced Graphs & DP (Extreme Hard)", ta: "மேம்பட்ட గ్రాఫ்ஸ் & DP (அதிக கடினம்)" },
        ];
        return topics[i] || { en: `Stage ${i + 1}`, ta: `நிலை ${i + 1}` };
    }

    // ---------- START STAGE / QUIZ ----------
    function startStage(stageIndex) {
        // prepare quiz runtime state
        STATE.quiz.stageIndex = stageIndex;
        STATE.quiz.currentQ = 0;
        STATE.quiz.correctCount = 0;
        STATE.quiz.stageScore = 0;
        STATE.quiz.comboStreak = 0;

        // grab stage questions
        ensureQuestionsData();
        const rawQuestions = window.QUESTIONS_DATA.stages[stageIndex].questions.slice(0, QUESTIONS_PER_STAGE); // copy
        // map and ensure structure: { id, text: {en,ta}, options: [{en,ta}], answerIndex }
        const normalized = rawQuestions.map((q) => ({
            id: q.id,
            text: q.text || { en: String(q.id), ta: String(q.id) },
            options: q.options.map((o) => (typeof o === "string" ? { en: o, ta: o } : o)),
            answerIndex: q.answerIndex,
        }));

        // shuffle questions order
        STATE.quiz.questions = shuffleArray(normalized);
        // but ensure exactly QUESTIONS_PER_STAGE length
        STATE.quiz.questions = STATE.quiz.questions.slice(0, QUESTIONS_PER_STAGE);

        // render quiz UI
        renderQuizHeader();
        renderCurrentQuestion();
        updateScoreDisplays();
        showSection(quizSection);
    }

    function renderQuizHeader() {
        const stageNum = STATE.quiz.stageIndex + 1;
        const stageName = window.QUESTIONS_DATA.stages[STATE.quiz.stageIndex].name[STATE.lang] || `Stage ${stageNum}`;
        stageTitle.textContent = `${stageName} - ${stageNum}`;
        updateProgressBar();
        nextBtn.style.display = "none";
        feedbackEl.className = "feedback";
        feedbackEl.style.display = "none";
    }

    // ---------- RENDER QUESTION ----------
    function renderCurrentQuestion() {
        const qIndex = STATE.quiz.currentQ;
        const q = STATE.quiz.questions[qIndex];
        if (!q) return;
        // render text
        const txt = typeof q.text === "object" ? (q.text[STATE.lang] || q.text.en) : q.text;
        questionText.textContent = txt;

        // options: clone and shuffle
        const options = q.options.map((opt, idx) => ({ idx, text: typeof opt === "object" ? (opt[STATE.lang] || opt.en) : opt }));

        const shuffled = shuffleArray(options);

        optionsContainer.innerHTML = "";
        shuffled.forEach((o) => {
            const btn = document.createElement("button");
            btn.className = "option-btn";
            btn.type = "button";
            btn.dataset.originalIndex = o.idx; // index of option in original q.options
            btn.textContent = o.text;
            btn.addEventListener("click", () => selectOption(btn, q, o.idx));
            optionsContainer.appendChild(btn);
        });

        // update question number and progress
        questionNumberDisplay.textContent = `Question ${qIndex + 1}/${QUESTIONS_PER_STAGE}`;
        updateProgressBar();
        nextBtn.style.display = "none";
        feedbackEl.style.display = "none";
    }

    // ---------- OPTION SELECT ----------
    function selectOption(buttonEl, questionObj, selectedIdx) {
        // disable all buttons
        Array.from(optionsContainer.children).forEach((b) => (b.disabled = true));

        const correctIdx = questionObj.answerIndex;
        const chosenOriginalIdx = parseInt(selectedIdx, 10);

        // find which button corresponds to correct option (because we shuffled)
        let correctBtn = null;
        Array.from(optionsContainer.children).forEach((b) => {
            if (parseInt(b.dataset.originalIndex, 10) === correctIdx) {
                correctBtn = b;
            }
        });

        if (chosenOriginalIdx === correctIdx) {
            // correct
            if (correctBtn) correctBtn.classList.add("correct");
            const basePoints = 10;
            let bonus = 0;
            STATE.quiz.comboStreak = (STATE.quiz.comboStreak || 0) + 1;
            if (COMBO_ENABLED) {
                const streak = Math.min(STATE.quiz.comboStreak, COMBO_BONUS.length - 1);
                bonus = COMBO_BONUS[streak] || 0;
            }
            const gained = basePoints + bonus;
            STATE.quiz.stageScore += gained;
            STATE.quiz.correctCount += 1;
            playSound(correctSound);
            showFeedback(true, gained);
            // confetti
            triggerConfetti();
            // update displays
            updateScoreDisplays();
        } else {
            // wrong
            if (correctBtn) correctBtn.classList.add("correct");
            buttonEl.classList.add("wrong");
            STATE.quiz.comboStreak = 0;
            playSound(wrongSound);
            showFeedback(false, 0, questionObj);
        }

        // reveal next button (or finish)
        nextBtn.style.display = "inline-block";
    }

    function showFeedback(isCorrect, gained = 0, questionObj = null) {
        feedbackEl.style.display = "block";
        feedbackEl.className = "feedback show " + (isCorrect ? "correct" : "wrong");
        if (isCorrect) {
            feedbackEl.textContent = STATE.lang === "ta" ? `சரி! +${gained} மதிப்பெண்கள்` : `Correct! +${gained} points`;
        } else {
            // optional: show correct answer text in both languages
            let correctText = "";
            if (questionObj) {
                const ai = questionObj.answerIndex;
                const opt = questionObj.options[ai];
                correctText = typeof opt === "object" ? (opt[STATE.lang] || opt.en) : opt;
            }
            const wrongMsg = STATE.lang === "ta" ? "தவறு." : "Incorrect.";
            feedbackEl.textContent = `${wrongMsg} ${STATE.lang === "ta" ? "சரி பதில்:" : "Correct answer:"} ${correctText}`;
        }
    }

    // ---------- NEXT QUESTION / FINISH ----------
    nextBtn.addEventListener("click", () => {
        const nextIndex = STATE.quiz.currentQ + 1;
        if (nextIndex < QUESTIONS_PER_STAGE) {
            STATE.quiz.currentQ = nextIndex;
            renderCurrentQuestion();
        } else {
            // stage complete
            completeStage();
        }
    });

    function completeStage() {
        // mark stage completed, award stage score to STATE.stages and STATE.totalScore
        const sIdx = STATE.quiz.stageIndex;
        const earned = STATE.quiz.stageScore || 0;
        STATE.stages[sIdx].completed = true;
        STATE.stages[sIdx].score = earned;
        // update total score (recompute)
        STATE.totalScore = STATE.stages.reduce((acc, s) => acc + (s.score || 0), 0);
        // unlock next stage if exists
        let unlockedMessage = "";
        if (sIdx + 1 < TOTAL_STAGES) {
            if (!STATE.stages[sIdx + 1].completed) {
                STATE.currentStageIndex = Math.max(STATE.currentStageIndex, sIdx + 1);
                unlockedMessage = STATE.lang === "ta" ? `அடுத்த நிலை ${sIdx + 2} திறக்கப்பட்டது!` : `Next stage ${sIdx + 2} unlocked!`;
            }
        } else {
            unlockedMessage = STATE.lang === "ta" ? `உங்கள் அனைவரும் முடிக்கப்பட்டது!` : `You've completed all stages!`;
        }

        // results stats
        finalScoreEl.textContent = earned;
        correctCountEl.textContent = `${STATE.quiz.correctCount}/${QUESTIONS_PER_STAGE}`;
        const acc = Math.round((STATE.quiz.correctCount / QUESTIONS_PER_STAGE) * 100);
        accuracyEl.textContent = `${acc}%`;
        stageUnlockMessage.textContent = unlockedMessage;

        // play sound & confetti
        playSound(stageCompleteSound);
        triggerConfetti(400);

        saveState();
        renderStageMap();
        showSection(resultsSection);
    }

    // ---------- BACK TO MAP ----------
    function backToMap() {
        // refresh header
        usernameDisplay.textContent = STATE.username || "";
        totalScoreDisplay.textContent = STATE.totalScore || 0;
        showSection(stageMapSection);
    }

    backToMapBtn && backToMapBtn.addEventListener("click", backToMap);
    backToMapFromResults && backToMapFromResults.addEventListener("click", backToMap);

    // ---------- LOGIN / LOGOUT ----------
    loginBtn.addEventListener("click", handleLogin);

    function handleLogin() {
        const username = (usernameInput.value || "").trim();
        // since user asked for username & password, prompt for password inline (quick prompt)
        if (!username) {
            usernameInput.classList.add("shake");
            setTimeout(() => usernameInput.classList.remove("shake"), 400);
            return;
        }
        // ask password via prompt (simple solution). Could be replaced by a dedicated password input in HTML.
        const password = prompt(STATE.lang === "ta" ? "கடவுச்சொல்லை உள்ளிடவும் (password):" : "Enter password:");
        if (password === null) {
            // user cancelled
            return;
        }
        // Accept any password (store it) — for demo only (no security)
        STATE.username = username;
        STATE.password = password;

        // initialize stages if first time
        if (!Array.isArray(STATE.stages) || STATE.stages.length !== TOTAL_STAGES) {
            STATE.stages = Array.from({ length: TOTAL_STAGES }, () => ({ completed: false, score: 0 }));
        }

        // if new user - reset progress? We'll preserve previous same-username data if saved. For simplicity, just save.
        saveState();

        renderStageMap();
        showSection(stageMapSection);
    }

    logoutBtn.addEventListener("click", () => {
        // Clear in-memory username & show login
        // Keep progress in localStorage (so logout preserves progress)
        STATE.username = null;
        STATE.password = null;
        saveState();
        showSection(loginSection);
    });
    // ---------- RESET PROGRESS ----------
    const resetProgressBtn = document.getElementById("resetProgressBtn");
    if (resetProgressBtn) {
        resetProgressBtn.addEventListener("click", () => {
            const ok = confirm(STATE.lang === "ta" ?
                "உங்கள் முன்னேற்றம் அழிக்கப்பட வேண்டுமா? இது மீண்டும் சீரமைக்கப்படும்." :
                "Reset all progress? This will clear completed stages and scores.");
            if (!ok) return;

            // Preserve username/password but reset progress
            STATE.stages = Array.from({ length: TOTAL_STAGES }, () => ({ completed: false, score: 0 }));
            STATE.totalScore = 0;
            STATE.currentStageIndex = 0;
            STATE.quiz = { stageIndex: 0, questions: [], currentQ: 0, correctCount: 0, stageScore: 0, comboStreak: 0 };

            saveState();
            renderStageMap();
            showSection(stageMapSection);
            alert(STATE.lang === "ta" ? "முன்னேற்றம் மீட்டமைக்கப்பட்டது." : "Progress has been reset.");
        });
    }


    // ---------- LANGUAGE TOGGLES ----------
    langToggle && langToggle.addEventListener("click", () => setLanguage(STATE.lang === "ta" ? "en" : "ta"));
    langToggleQuiz && langToggleQuiz.addEventListener("click", () => setLanguage(STATE.lang === "ta" ? "en" : "ta"));

    // ---------- UI UPDATES ----------
    function updateScoreDisplays() {
        quizScoreDisplay.textContent = STATE.quiz.stageScore || 0;
        comboDisplay.textContent = COMBO_ENABLED && STATE.quiz.comboStreak > 1 ? `x${STATE.quiz.comboStreak}` : "";
        totalScoreDisplay.textContent = STATE.totalScore || 0;
    }

    function updateProgressBar() {
        const qIndex = STATE.quiz.currentQ || 0;
        const percent = Math.round(((qIndex) / (QUESTIONS_PER_STAGE)) * 100);
        progressBar.style.width = `${percent}%`;
    }

    // ---------- SOUNDS ----------
    function playSound(audioEl) {
        try {
            if (!audioEl) return;
            audioEl.currentTime = 0;
            audioEl.play();
        } catch (e) {
            // ignore autoplay errors
        }
    }

    // ---------- SHUFFLE ----------
    function shuffleArray(arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    // ---------- CONFETTI (simple) ----------
    const confetti = (function() {
        const canvas = confettiCanvas;
        const ctx = canvas.getContext("2d");
        let W = (canvas.width = window.innerWidth);
        let H = (canvas.height = window.innerHeight);
        let particles = [];
        let running = false;

        window.addEventListener("resize", () => {
            W = canvas.width = window.innerWidth;
            H = canvas.height = window.innerHeight;
        });

        function random(min, max) {
            return Math.random() * (max - min) + min;
        }

        function spawn(count) {
            for (let i = 0; i < count; i++) {
                particles.push({
                    x: random(0, W),
                    y: random(-50, 0),
                    vx: random(-2, 2),
                    vy: random(2, 6),
                    size: random(6, 12),
                    color: `hsl(${Math.floor(random(0, 360))}, 70%, 50%)`,
                    rot: random(0, Math.PI * 2),
                    drot: random(-0.1, 0.1),
                });
            }
            if (!running) {
                running = true;
                requestAnimationFrame(loop);
            }
        }

        function loop() {
            ctx.clearRect(0, 0, W, H);
            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i];
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.05; // gravity
                p.rot += p.drot;
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = p.color;
                ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
                ctx.restore();

                if (p.y > H + 50) {
                    particles.splice(i, 1);
                }
            }
            if (particles.length > 0) requestAnimationFrame(loop);
            else running = false;
        }

        return {
            burst: (n = 80) => spawn(n),
        };
    })();

    function triggerConfetti(num = 100) {
        try {
            confetti.burst(num);
        } catch (e) {
            // ignore
        }
    }

    // ---------- BOOTSTRAP ----------
    function firstRunSetup() {
        // create default state if nothing saved
        if (!Array.isArray(STATE.stages) || STATE.stages.length !== TOTAL_STAGES) {
            STATE.stages = Array.from({ length: TOTAL_STAGES }, () => ({ completed: false, score: 0 }));
        }
    }

    function init() {
        ensureQuestionsData();
        const loaded = loadState();
        firstRunSetup();

        // If a user is already logged in, show map, else login
        if (loaded && STATE.username) {
            renderStageMap();
            showSection(stageMapSection);
        } else {
            showSection(loginSection);
        }

        // Attach logout button behavior (already done), set display language initially
        setLanguage(STATE.lang);

        // Attach static display of username in login (placeholder)
        usernameInput.addEventListener("keyup", (e) => {
            if (e.key === "Enter") handleLogin();
        });

        // Render initially
        renderStageMap();
    }

    // ---------- INITIALIZE ----------
    init();

    // ---------- UTILITY: Expose for debugging ----------
    window.AlgoQuest = {
        STATE,
        saveState,
        loadState,
        startStage,
        triggerConfetti,
    };
})();