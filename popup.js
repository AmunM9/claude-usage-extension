let lastUpdateTs = 0;

document.addEventListener('DOMContentLoaded', () => {
    // Traducción estática
    document.querySelectorAll('[data-i18n]').forEach(el => {
        el.textContent = chrome.i18n.getMessage(el.getAttribute('data-i18n'));
    });

    const themeSelect = document.getElementById('themeSelect');
    const savedTheme = localStorage.getItem('themePreference') || 'system';
    themeSelect.value = savedTheme;
    applyTheme(savedTheme);
    
    themeSelect.addEventListener('change', () => {
        const newTheme = themeSelect.value;
        localStorage.setItem('themePreference', newTheme);
        applyTheme(newTheme);
    });

    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (themeSelect.value === 'system') {
            applyTheme('system');
        }
    });

    document.getElementById('btnRefresh').addEventListener('click', updateUsageFromAPI);
    updateUsageFromAPI();
    
    setInterval(updateLastUpdatedText, 60000);
    
    const link = document.getElementById('fullUsageLink');
    if (link) {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                const props = { url: 'https://claude.ai/settings/usage' };
                if (tabs && tabs.length > 0) {
                    props.index = tabs[0].index + 1;
                }
                chrome.tabs.create(props);
            });
        });
    }
});

function applyTheme(preference) {
    let actualTheme = preference;
    if (preference === 'system') {
        actualTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.dataset.theme = actualTheme;
}

function updateLastUpdatedText() {
    if (!lastUpdateTs) return;
    const diffMs = Date.now() - lastUpdateTs;
    const diffMin = Math.floor(diffMs / 60000);
    const textEl = document.getElementById('lastUpdatedText');
    if (diffMin < 1) {
        textEl.textContent = chrome.i18n.getMessage("updatedJustNow");
    } else if (diffMin === 1) {
        textEl.textContent = chrome.i18n.getMessage("updatedOneMin");
    } else {
        textEl.textContent = chrome.i18n.getMessage("updatedMins", [diffMin.toString()]);
    }
}

async function updateUsageFromAPI() {
    const btnRefresh = document.getElementById('btnRefresh');
    btnRefresh.disabled = true;
    btnRefresh.classList.add('spin');

    try {
        const cookie = await new Promise(resolve => {
            chrome.cookies.get({ url: 'https://claude.ai', name: 'lastActiveOrg' }, resolve);
        });

        if (!cookie || !cookie.value) {
            throw new Error("UNAUTHORIZED");
        }

        const orgId = cookie.value;
        const response = await fetch(`https://claude.ai/api/organizations/${orgId}/usage`, {
            headers: {
                'accept': '*/*',
                'anthropic-client-platform': 'web_claude_ai',
                'anthropic-client-version': '1.0.0',
                'content-type': 'application/json'
            }
        });

        if (!response.ok) {
            if (response.status === 401 || response.status === 403) {
                throw new Error("UNAUTHORIZED");
            }
            throw new Error(`Error de red: ${response.status}`);
        }

        const usageData = await response.json();
        
        chrome.storage.local.set({ claude_usage: usageData });
        lastUpdateTs = Date.now();
        updateLastUpdatedText();
        renderUsageUI(usageData);

    } catch (e) {
        console.error("Error fetching usage data", e);
        if (e.message === "UNAUTHORIZED") {
            chrome.storage.local.remove('claude_usage');
            const loadingEl = document.getElementById('loading');
            loadingEl.textContent = chrome.i18n.getMessage("errorNoSession");
            loadingEl.style.display = 'flex';
            
            document.getElementById('blockSession').style.display = 'none';
            document.getElementById('blockWeekly').style.display = 'none';
            document.getElementById('blockExtra').style.display = 'none';
            
            lastUpdateTs = Date.now();
            updateLastUpdatedText();
        } else {
            chrome.storage.local.get(['claude_usage'], (result) => {
                if (result.claude_usage) {
                    renderUsageUI(result.claude_usage);
                } else {
                    document.getElementById('loading').textContent = chrome.i18n.getMessage("errorFallback");
                    document.getElementById('loading').style.display = 'flex';
                }
            });
        }
    } finally {
        btnRefresh.disabled = false;
        btnRefresh.classList.remove('spin');
    }
}

function renderUsageUI(usage) {
    document.getElementById('loading').style.display = 'none';

    if (usage.five_hour) {
        renderSection('blockSession', 'pctTextSession', 'timeSession', 'fillSession', usage.five_hour, "in ");
    }

    if (usage.seven_day) {
        renderSection('blockWeekly', 'pctTextWeekly', 'timeWeekly', 'fillWeekly', usage.seven_day, "at ");
    }

    if (usage.extra_usage && usage.extra_usage.is_enabled) {
        document.getElementById('blockExtra').style.display = 'block';
        
        const usdLimit = (usage.extra_usage.monthly_limit / 100);
        const usdUsed = ((usage.extra_usage.used_credits || 0) / 100); 
        
        document.getElementById('usdGastado').textContent = chrome.i18n.getMessage("usdSpent", [usdUsed.toFixed(2)]);
        
        const extraLimitContainer = document.getElementById('extraLimitValue');
        extraLimitContainer.textContent = ''; 

        const flexContainer = document.createElement('div');
        flexContainer.className = 'extra-limit-container';

        const textDiv = document.createElement('div');
        
        const limitValue = document.createElement('div');
        limitValue.style.fontSize = '15px';
        limitValue.style.fontWeight = '500';
        limitValue.textContent = `USD ${Math.floor(usdLimit)}`;
        
        const limitLabel = document.createElement('div');
        limitLabel.style.fontSize = '14px';
        limitLabel.style.color = 'var(--text-muted)';
        limitLabel.style.marginTop = '2px';
        limitLabel.textContent = chrome.i18n.getMessage("monthlyLimit");

        textDiv.appendChild(limitValue);
        textDiv.appendChild(limitLabel);
        flexContainer.appendChild(textDiv);
        extraLimitContainer.appendChild(flexContainer);
        
        const pct = Math.min(100, (usdUsed / usdLimit) * 100);
        document.getElementById('pctTextExtra').textContent = chrome.i18n.getMessage("percentUsed", [Math.floor(pct).toString()]);
        
        const fill = document.getElementById('fillExtra');
        fill.style.width = pct + "%";
        
        if (pct >= 80) fill.style.backgroundColor = '#f44336';
        else if (pct >= 50) fill.style.backgroundColor = '#ffc107';
        else fill.style.backgroundColor = 'var(--progress-fill)';
    }
}

function renderSection(blockId, pctId, timeId, fillId, data, timePrefix) {
    document.getElementById(blockId).style.display = 'block';
    
    const pct = data.utilization || 0;
    document.getElementById(pctId).textContent = chrome.i18n.getMessage("percentUsed", [Math.floor(pct).toString()]);
    
    const fill = document.getElementById(fillId);
    fill.style.width = Math.min(100, pct) + "%";
    
    if (pct >= 80) fill.style.backgroundColor = '#f44336';
    else if (pct >= 50) fill.style.backgroundColor = '#ffc107';
    else fill.style.backgroundColor = 'var(--progress-fill)';
    
    if (data.resets_at) {
        const resetsAt = new Date(data.resets_at);
        if (!isNaN(resetsAt.getTime())) {
            if (timePrefix.includes("in ")) { 
                const diffMs = resetsAt - new Date();
                if (diffMs > 0) {
                    const diffHr = Math.floor(diffMs / 3600000);
                    const diffMin = Math.floor((diffMs % 3600000) / 60000);
                    if (diffHr > 0) {
                        document.getElementById(timeId).textContent = chrome.i18n.getMessage("resetIn", [diffHr.toString(), diffMin.toString()]);
                    } else {
                        document.getElementById(timeId).textContent = chrome.i18n.getMessage("resetInMins", [diffMin.toString()]);
                    }
                } else {
                    document.getElementById(timeId).textContent = chrome.i18n.getMessage("resetDone");
                }
            } else { 
                const userLang = chrome.i18n.getUILanguage() || 'es';
                const formatter = new Intl.DateTimeFormat(userLang, { month: 'short', day: 'numeric' });
                document.getElementById(timeId).textContent = chrome.i18n.getMessage("resetAt", [formatter.format(resetsAt)]);
            }
        }
    } else {
        document.getElementById(timeId).textContent = "";
    }
}
