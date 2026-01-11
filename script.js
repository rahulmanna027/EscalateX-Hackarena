// --- STATE & CONFIG ---
let currentPatientId = null;
let currentUsername = 'User';
let medicines = [];
let appSettings = JSON.parse(localStorage.getItem('settings')) || { theme: 'light', timeFormat: '24' };
let alertedMinutes = new Set();
let isAuthenticated = false;
let activeAlarm = null; 
let fadeInterval = null; 
let pendingAction = null; 

// --- DOM ELEMENTS ---
const loginView = document.getElementById('login-view');
const appView = document.getElementById('app-view');
const loginForm = document.getElementById('loginForm');
const logoutBtn = document.getElementById('btn-logout');
const mobileMenuBtn = document.getElementById('mobile-menu-btn'); 

// View Navigation Elements
const navDashboard = document.getElementById('nav-dashboard');
const navSettings = document.getElementById('nav-settings');
const viewDashboard = document.getElementById('view-dashboard');
const viewSettings = document.getElementById('view-settings');
const btnClearMeds = document.getElementById('btn-clear-meds');
const btnDeleteAccount = document.getElementById('btn-delete-account');

// Transition Elements
const transitionOverlay = document.getElementById('transition-overlay');
const transitionText = document.getElementById('transition-text');

// App Elements
const listEl = document.getElementById('medicineList');
const formEl = document.getElementById('medForm');
const notifyContainer = document.getElementById('notifyContainer');
const clockEl = document.getElementById('clock');
const totalMedsEl = document.getElementById('totalMeds');
const takenCountEl = document.getElementById('takenCount');
const greetingEl = document.getElementById('greeting');
const themeToggle = document.getElementById('theme-toggle');
const timeFormatToggle = document.getElementById('time-format-toggle');
const dateDisplayEl = document.getElementById('date-display');

// New Elements for Weekly System
const repeatToggle = document.getElementById('repeatToggle');
const endDateRow = document.getElementById('endDateRow');
const medEndDate = document.getElementById('medEndDate');
const dateLabel = document.getElementById('dateLabel');

// Modal Elements
const profileBtn = document.getElementById('btn-profile-view');
const profileModal = document.getElementById('profile-modal');
const closeProfileBtn = document.getElementById('btn-close-profile');
const profileNameDisplay = document.getElementById('profile-name-display');
const profileIdDisplay = document.getElementById('profile-id-display');

// Confirm Modal Elements
const confirmModal = document.getElementById('confirm-modal');
const confirmTitle = document.getElementById('confirm-title');
const confirmMsg = document.getElementById('confirm-msg');
const btnConfirmYes = document.getElementById('btn-confirm-yes');
const btnConfirmCancel = document.getElementById('btn-confirm-cancel');

// HELPER: TRANSITION ANIMATION
function showTransition(message, callback) {
    transitionText.innerText = message;
    transitionOverlay.classList.remove('hidden');

    setTimeout(() => {
        if (callback) callback();
        
        setTimeout(() => {
            transitionOverlay.classList.add('hidden');
        }, 500); 

    }, 2000); 
}

// INITIALIZATION
function checkAuth() {
    const storedAuth = localStorage.getItem('auth');
    const storedId = localStorage.getItem('currentPatientId');
    const storedName = localStorage.getItem('currentUsername');

    if (storedAuth === 'true' && storedId) {
        showTransition("Welcome Back!", () => {
            isAuthenticated = true;
            currentPatientId = storedId;
            currentUsername = storedName || 'User';
            loginView.classList.add('hidden');
            appView.classList.remove('hidden');
            initApp();
        });
    } else {
        loginView.classList.remove('hidden');
        appView.classList.add('hidden');
        transitionOverlay.classList.add('hidden');
    }
}

if ("Notification" in window) { Notification.requestPermission(); }

// LOGIN
loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const idInput = document.getElementById('login-id').value.trim();
    const nameInput = document.getElementById('login-name').value.trim();
    const passInput = document.getElementById('login-pass').value;

    if(idInput && nameInput && passInput) {
        if(!activeAlarm) activeAlarm = new Audio('alert.mp3');
        activeAlarm.volume = 0;
        activeAlarm.play().then(() => {
            activeAlarm.pause();
            activeAlarm.currentTime = 0;
        }).catch(e => console.log("Warm-up skipped:", e));

        showTransition("Authenticating...", () => {
            isAuthenticated = true;
            currentPatientId = idInput;
            currentUsername = nameInput;
            localStorage.setItem('auth', 'true');
            localStorage.setItem('currentPatientId', currentPatientId);
            localStorage.setItem('currentUsername', currentUsername);
            
            loginView.classList.add('hidden');
            appView.classList.remove('hidden');
            initApp();
        });
    }
});

// LOGOUT
logoutBtn.addEventListener('click', () => {
    stopAlarm(); 
    showTransition("Logging Out...", () => {
        isAuthenticated = false;
        localStorage.removeItem('auth');
        localStorage.removeItem('currentPatientId');
        localStorage.removeItem('currentUsername');
        location.reload(); 
    });
});

// NAVIGATION SWITCHING
navDashboard.addEventListener('click', () => switchView('dashboard'));
navSettings.addEventListener('click', () => switchView('settings'));

function switchView(viewName) {
    if (viewName === 'dashboard') {
        viewSettings.classList.add('hidden');
        viewDashboard.classList.remove('hidden');
        navDashboard.classList.add('active');
        navSettings.classList.remove('active');
    } else if (viewName === 'settings') {
        viewDashboard.classList.add('hidden');
        viewSettings.classList.remove('hidden');
        navSettings.classList.add('active');
        navDashboard.classList.remove('active');
    }
}

// CONFIRM MODAL LOGIC
function openConfirm(title, message, action) {
    confirmTitle.innerText = title;
    confirmMsg.innerText = message;
    
    // Hide message element if empty to fix spacing
    if(message === '') {
        confirmMsg.style.display = 'none';
    } else {
        confirmMsg.style.display = 'block';
    }

    pendingAction = action;
    confirmModal.classList.remove('hidden');
    setTimeout(() => confirmModal.classList.add('active'), 10);
}

function closeConfirm() {
    confirmModal.classList.remove('active');
    setTimeout(() => {
        confirmModal.classList.add('hidden');
        pendingAction = null;
    }, 300);
}

btnConfirmCancel.addEventListener('click', closeConfirm);
btnConfirmYes.addEventListener('click', () => {
    if(pendingAction) pendingAction();
    closeConfirm();
});

// SETTINGS ACTIONS
if(btnClearMeds) {
    btnClearMeds.addEventListener('click', () => {
        if(medicines.length === 0) {
            showNotification('success', 'List Already Cleared', 'Nothing left to clean.');
            return;
        }

        // No message, just title
        openConfirm('Clear Medicines?', '', () => {
            medicines = [];
            saveData();
            renderList();
            updateStats();
            showNotification('success', 'List Cleared', 'All medicines have been removed.');
        });
    });
}

if(btnDeleteAccount) {
    btnDeleteAccount.addEventListener('click', () => {
        // UPDATED: No message, just title
        openConfirm('Delete Account?', '', () => {
            showTransition("Deleting Account...", () => {
                localStorage.clear();
                location.reload();
            });
        });
    });
}


// MOBILE MENU TOGGLE
if(mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
        document.querySelector('.sidebar').classList.toggle('active');
    });
}

document.addEventListener('click', (e) => {
    const sidebar = document.querySelector('.sidebar');
    if (window.innerWidth <= 768 && 
        sidebar.classList.contains('active') && 
        !sidebar.contains(e.target) && 
        e.target !== mobileMenuBtn && 
        !mobileMenuBtn.contains(e.target)) {
        sidebar.classList.remove('active');
    }
});

// TOGGLE REPEAT
repeatToggle.addEventListener('change', (e) => {
    if(e.target.checked) {
        endDateRow.classList.remove('hidden');
        dateLabel.innerText = "Start Date";
        medEndDate.required = true;
    } else {
        endDateRow.classList.add('hidden');
        dateLabel.innerText = "Date";
        medEndDate.required = false;
        medEndDate.value = '';
    }
});

// PROFILE MODAL
profileBtn.addEventListener('click', () => {
    profileNameDisplay.innerText = currentUsername;
    profileIdDisplay.innerHTML = `<strong><i class="fa-solid fa-id-badge"></i> Patient ID:</strong> ${currentPatientId}`;
    profileModal.classList.remove('hidden');
    setTimeout(() => profileModal.classList.add('active'), 10);
});

function closeModal() {
    profileModal.classList.remove('active');
    setTimeout(() => profileModal.classList.add('hidden'), 300);
}

closeProfileBtn.addEventListener('click', closeModal);
window.addEventListener('click', (e) => {
    if (e.target === profileModal) closeModal();
});

// THEME & TIME FORMAT
function applySettings() {
    document.documentElement.setAttribute('data-theme', appSettings.theme);
    const themeText = document.getElementById('theme-text');
    const themeIcon = themeToggle.querySelector('.theme-icon-container');
    
    if (appSettings.theme === 'dark') {
        themeIcon.innerHTML = '<i class="fa-solid fa-sun"></i>';
        themeText.innerText = 'Light Mode';
    } else {
        themeIcon.innerHTML = '<i class="fa-solid fa-moon"></i>';
        themeText.innerText = 'Dark Mode';
    }

    const timeText = document.getElementById('time-format-text');
    timeText.innerText = appSettings.timeFormat === '12' ? '24H Format' : '12H Format';
}

themeToggle.addEventListener('click', () => {
    appSettings.theme = appSettings.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('settings', JSON.stringify(appSettings));
    applySettings();
});

timeFormatToggle.addEventListener('click', () => {
    appSettings.timeFormat = appSettings.timeFormat === '24' ? '12' : '24';
    localStorage.setItem('settings', JSON.stringify(appSettings));
    applySettings();
    renderList();
    updateClock();
});

function formatTimeDisplay(isoTime) {
    if (appSettings.timeFormat === '24') return isoTime;
    const [h, m] = isoTime.split(':');
    let hour = parseInt(h);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    hour = hour % 12 || 12; 
    return `${hour}:${m} ${ampm}`;
}

// APP INIT
function initApp() {
    loadData();
    applySettings();
    renderList();
    updateClock(); 
    updateStats();
    setGreeting();
    
    const now = new Date();
    const msUntilNextSecond = 1000 - now.getMilliseconds();
    setTimeout(() => {
        updateClock();
        setInterval(updateClock, 1000);
    }, msUntilNextSecond);
}

function loadData() {
    const key = `meds_${currentPatientId}`;
    medicines = JSON.parse(localStorage.getItem(key)) || [];
}

function saveData() {
    const key = `meds_${currentPatientId}`;
    localStorage.setItem(key, JSON.stringify(medicines));
}

// MEDICINE LOGIC
formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('medName').value;
    const dosage = document.getElementById('medDosage').value;
    const dateVal = document.getElementById('medDate').value;
    const time = document.getElementById('medTime').value;
    const isRepeat = repeatToggle.checked;
    const endDateVal = document.getElementById('medEndDate').value;

    let countAdded = 0;

    if (isRepeat && endDateVal) {
        const start = new Date(dateVal);
        const end = new Date(endDateVal);
        const diffTime = Math.abs(end - start);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
        
        if (end < start) {
            alert("End date must be after start date.");
            return;
        }
        if (diffDays > 365) {
             alert("Maximum scheduling range is 1 year.");
             return;
        }

        let loopDate = new Date(start);
        while (loopDate <= end) {
            const dateStr = loopDate.toISOString().split('T')[0];
            const med = { id: Date.now() + Math.random(), name, dosage, date: dateStr, time, taken: false };
            medicines.push(med);
            countAdded++;
            loopDate.setDate(loopDate.getDate() + 1);
        }
    } else {
        const med = { id: Date.now(), name, dosage, date: dateVal, time, taken: false };
        medicines.push(med);
        countAdded = 1;
    }

    saveData();
    renderList();
    formEl.reset();
    
    document.getElementById('medDate').value = ''; 
    repeatToggle.checked = false;
    repeatToggle.dispatchEvent(new Event('change'));
    
    showNotification('success', 'Scheduled', `${countAdded} reminder(s) added.`);
});

window.deleteMed = function(id) {
    const targetId = String(id);
    medicines = medicines.filter(m => String(m.id) !== targetId); 
    saveData();
    renderList();
    updateStats();
    showNotification('success', 'Deleted', 'Medicine removed.');
};

window.toggleTaken = function(id) {
    const med = medicines.find(m => String(m.id) === String(id));
    if(med) {
        med.taken = true; 
        saveData();
        renderList();
        updateStats();
        showNotification('success', 'Taken', `${med.name} marked as taken.`);
    }
};

function renderList() {
    listEl.innerHTML = '';
    const now = new Date();
    
    if(medicines.length === 0) {
        listEl.innerHTML = `
            <div style="text-align:center; padding: 3rem 1rem; color: var(--text-sub);">
                <div style="background: var(--bg-body); width: 80px; height: 80px; border-radius: 50%; display:flex; align-items:center; justify-content:center; margin: 0 auto 15px auto;">
                    <i class="fa-solid fa-clipboard-list" style="font-size: 2rem; opacity: 0.5;"></i>
                </div>
                <h4 style="margin-bottom: 5px;">No Medicines Found</h4>
                <p style="font-size: 0.85rem;">Add a schedule to get started.</p>
            </div>`;
        updateStats();
        return;
    }

    medicines.sort((a, b) => {
        const dateA = new Date(`${a.date}T${a.time}`);
        const dateB = new Date(`${b.date}T${b.time}`);
        return dateA - dateB;
    });

    medicines.forEach(med => {
        const medDateTime = new Date(`${med.date}T${med.time}`);
        const isFuture = medDateTime > now; 
        
        const displayTime = formatTimeDisplay(med.time);
        const dateObj = new Date(med.date);
        const displayDate = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

        const deleteBtn = `<button class="btn-icon btn-delete" onclick="deleteMed('${med.id}')" title="Delete"><i class="fa-solid fa-trash"></i></button>`;
        
        let buttonsHtml = '';

        if(med.taken) {
            buttonsHtml = deleteBtn;
        } else {
            let btnClass = 'btn-icon btn-check';
            let disabledAttr = '';
            let titleText = 'Mark Taken';
            
            if (isFuture) {
                btnClass += ' btn-disabled';
                disabledAttr = 'disabled';
                titleText = 'Wait for scheduled time';
            }

            const checkBtn = `<button class="${btnClass}" onclick="toggleTaken('${med.id}')" title="${titleText}" ${disabledAttr}><i class="fa-solid fa-check"></i></button>`;
            
            buttonsHtml = `${checkBtn}${deleteBtn}`;
        }

        const item = document.createElement('div');
        item.className = `med-item ${med.taken ? 'taken' : ''}`;
        
        item.innerHTML = `
            <div class="med-time">
                <span style="font-size: 0.75rem; opacity: 0.9; margin-bottom:2px;">${displayDate}</span>
                <span style="font-size: 1.1rem;">${displayTime}</span>
            </div>
            <div class="med-info">
                <div class="med-name">${med.name}</div>
                <div class="med-dose"><i class="fa-solid fa-pills" style="font-size:0.7rem; margin-right:4px;"></i> ${med.dosage}</div>
            </div>
            <div class="med-actions">
                ${buttonsHtml}
            </div>
        `;
        listEl.appendChild(item);
    });
    updateStats();
};

// AUDIO LOGIC
function playAlarmLoop() {
    if(!activeAlarm) activeAlarm = new Audio('alert.mp3');
    activeAlarm.loop = true;
    activeAlarm.volume = 1;
    if(fadeInterval) clearInterval(fadeInterval);
    activeAlarm.play().catch(e => console.log("Audio play failed:", e));
}

window.stopAlarm = () => {
    if(activeAlarm && !activeAlarm.paused) {
        if(fadeInterval) clearInterval(fadeInterval);
        fadeInterval = setInterval(() => {
            if(activeAlarm.volume > 0.1) {
                activeAlarm.volume -= 0.1;
            } else {
                activeAlarm.volume = 0;
                activeAlarm.pause();
                activeAlarm.currentTime = 0;
                clearInterval(fadeInterval);
            }
        }, 100);
    }
};

// ALERTS
function updateClock() {
    const now = new Date();
    
    // Update Header Date
    const dateStr = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    if(dateDisplayEl) dateDisplayEl.innerText = dateStr;

    // Update Header Time
    const timeForLogic = now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
    
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateForLogic = `${year}-${month}-${day}`;

    const is12Hour = appSettings.timeFormat === '12';
    const timeForDisplay = now.toLocaleTimeString('en-US', { hour12: is12Hour, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    clockEl.innerText = timeForDisplay;

    renderList();

    // Alarm Check
    if(!alertedMinutes.has(timeForLogic)) {
        medicines.forEach(med => {
            if(med.date === dateForLogic && med.time === timeForLogic && !med.taken) {
                triggerAlarm(med);
            }
        });
        alertedMinutes.add(timeForLogic);
        setTimeout(() => alertedMinutes.delete(timeForLogic), 65000);
    }
}

function triggerAlarm(med) {
    playAlarmLoop();
    renderList();

    if (Notification.permission === "granted") {
        new Notification(`Medicine Reminder: ${med.name}`, {
            body: `Time to take your ${med.dosage}.`,
            icon: 'https://cdn-icons-png.flaticon.com/512/3004/3004458.png',
            silent: true
        });
    }

    setTimeout(() => {
        showNotification('alert', 'Medicine Time!', `Take ${med.name} (${med.dosage})`, true);
    }, 1000);
}

function showNotification(type, title, msg, isAlarm = false) {
    notifyContainer.innerHTML = '';

    const toast = document.createElement('div');
    const colorClass = type === 'alert' ? 'alert' : 'success';
    const icon = type === 'alert' ? 'fa-exclamation-triangle' : 'fa-check-circle';

    let buttonHtml = '';
    if(isAlarm) {
        buttonHtml = `<button onclick="stopAlarm(); this.parentElement.remove()" class="btn btn-danger btn-sm" style="margin-left:auto;">Stop Alarm</button>`;
    }

    toast.className = `notify-toast ${colorClass}`;
    toast.innerHTML = `
        <div style="font-size: 1.2rem;"><i class="fa-solid ${icon}"></i></div>
        <div style="flex:1;">
            <h4 style="font-size: 0.95rem; margin-bottom: 2px;">${title}</h4>
            <p style="font-size: 0.85rem; opacity: 0.8;">${msg}</p>
        </div>
        ${buttonHtml}
    `;
    notifyContainer.appendChild(toast);
    
    if(!isAlarm) {
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 500);
        }, 5000);
    }
}

function updateStats() {
    const taken = medicines.filter(m => m.taken).length;
    const active = medicines.length - taken;
    
    totalMedsEl.innerText = active; 
    takenCountEl.innerText = taken;
}

function setGreeting() {
    const hour = new Date().getHours();
    let text;
    if (hour >= 5 && hour < 12) text = "Good Morning";
    else if (hour >= 12 && hour < 17) text = "Good Afternoon";
    else if (hour >= 17 && hour < 21) text = "Good Evening";
    else text = "Good Night";
    greetingEl.innerText = `${text}, ${currentUsername}`;
}

// PASSWORD TOGGLE LOGIC
const togglePasswordBtn = document.getElementById('togglePassword');
const passwordInput = document.getElementById('login-pass');

if(togglePasswordBtn && passwordInput) {
    togglePasswordBtn.addEventListener('click', function() {
        // Toggle the type attribute
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);
        
        // Toggle the eye icon
        this.classList.toggle('fa-eye');
        this.classList.toggle('fa-eye-slash');
    });
}

checkAuth();