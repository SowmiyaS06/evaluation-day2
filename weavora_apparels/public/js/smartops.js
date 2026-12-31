
const { createApp } = Vue;

function icon(path) {
    return `<svg xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round">
        ${path}
    </svg>`;
}

const icons = {

    dashboard: icon(`
        <rect x="3" y="3" width="7" height="7" rx="2"/>
        <rect x="14" y="3" width="7" height="7" rx="2"/>
        <rect x="3" y="14" width="7" height="7" rx="2"/>
        <rect x="14" y="14" width="7" height="7" rx="2"/>
    `),

    garment: icon(`
        <path d="M8 3L3 5L1 10L6 12V21H18V12L23 10L21 5L16 3"/>
        <path d="M8 3C8 8 16 8 16 3"/>
    `),

    rental: icon(`
        <rect x="3" y="5" width="18" height="16" rx="2"/>
        <path d="M7 3V7M17 3V7M3 10H21"/>
        <path d="M8 15L11 18L16 13"/>
    `),

    alteration: icon(`
        <circle cx="6" cy="6" r="3"/>
        <circle cx="6" cy="18" r="3"/>
        <path d="M8 8L20 20M8 16L20 4"/>
    `),

    insights: icon(`
        <path d="M9 18H15"/>
        <path d="M10 22H14"/>
        <path d="M8 15C2 10 5 3 12 3C19 3 22 10 16 15"/>
        <path d="M12 7V12"/>
    `),

    reports: icon(`
        <path d="M4 3H15L20 8V21H4Z"/>
        <path d="M15 3V8H20"/>
        <path d="M8 12H16M8 16H16"/>
    `),

    available: icon(`
        <circle cx="12" cy="12" r="9"/>
        <path d="M8 12L11 15L16 9"/>
    `),

    maintenance: icon(`
        <path d="M14 6A5 5 0 0 0 8 12L3 17
                 A3 3 0 0 0 7 21L12 16
                 A6 6 0 0 0 20 8L16 12L12 8L16 4Z"/>
    `),

    warning: icon(`
        <path d="M12 3L22 21H2Z"/>
        <path d="M12 9V14M12 17V18"/>
    `),

    retirement: icon(`
        <circle cx="12" cy="12" r="9"/>
        <path d="M12 7V12L16 14"/>
    `),

    money: icon(`
        <path d="M6 4H18M6 9H18"/>
        <path d="M6 4C17 4 17 13 6 13L16 21"/>
    `)

};


createApp({

    data() {

        return {

            alerts: [],
            
            alertFilter: "All",
            readAlertKeys: [],
    



            timelineEvents: [],
            timelineLoading: false,
            timelineError: "",
            timelineRequestId: 0,



            globalQuery: "",
            globalResults: [],
            globalLoading: false,
            globalError: "",
            globalIndex: 0,
            globalTimer: null,
            globalRequestId: 0,
            globalShortcut: null,



            page: "overview",

            role: "",
            fullName: "",
            modules: [],
            tasks: [],
            lastUpdated: "",
            refreshing: false,
            refreshTimer: null,
            taskFilter: "All",
            sidebarOpen: false,

            loading: true,
            loaded: false,
            error: "",

            user: "",
            company: "",

            stats: {},
            garments: [],
            exceptions: [],

            search: "",
            statusFilter: "",

            selectedGarment: null,
            selectedSerial: "",

            recovery: null,
            recoveryLoading: false,

            aiConfigured: false,
            customerRequest: "",
            instructions: "",
            confirmed: false,
            generating: false,

            alterations: [],

            reportRows: [],
            reportLoading: false,

            allNavigation: [
                {
                    id: "overview",
                    label: "Overview",
                    icon: icons.dashboard
                },
                {
                    id: "garments",
                    label: "Garments",
                    icon: icons.garment
                },
                {
                    id: "rental",
                    label: "Rental Operations",
                    icon: icons.rental
                },
                {
                    id: "alterations",
                    label: "Alteration Assistant",
                    icon: icons.alteration
                },
                {
                    id: "tasks",
                    label: "My Tasks",
                    icon: icons.reports
                },
                {
                    id: "insights",
                    label: "AI Insights",
                    icon: icons.insights
                },
                {
                    id: "reports",
                    label: "Reports",
                    icon: icons.reports
                }
            ]
        };
    },


    
    computed: {

        unreadAlerts() {

            return this.alerts.filter(
                alert => !this.isAlertRead(alert)
            );
        },

        unreadCount() {

            return this.unreadAlerts.length;
        },
    

        alertFilters() {

            return [

                {
                    name: "All",
                    count: this.alerts.length,
                    color: "wv-all-filter"
                },

                {
                    name: "High",
                    count: this.alerts.filter(
                        a => a.severity === "High"
                    ).length,
                    color: "wv-high-filter"
                },

                {
                    name: "Medium",
                    count: this.alerts.filter(
                        a => a.severity === "Medium"
                    ).length,
                    color: "wv-medium-filter"
                },

                {
                    name: "Low",
                    count: this.alerts.filter(
                        a => a.severity === "Low"
                    ).length,
                    color: "wv-low-filter"
                }

            ];
        },

        
        filteredAlerts() {

            if (this.alertFilter === "Unread") {
                return this.unreadAlerts;
            }
    

            if (this.alertFilter === "All") {
                return this.alerts;
            }

            return this.alerts.filter(
                alert => alert.severity === this.alertFilter
            );
        },



        navigation() {

            return this.allNavigation
                .filter(item => (this.modules || []).includes(item.id))
                .map(item => {

                    if (item.id === "tasks") {

                        const labels = {
                            "Administrator": "Task Monitor",
                            "QC Inspector": "QC Inspections",
                            "Tailor": "My Tasks"
                        };

                        return {
                            ...item,
                            label: labels[this.role] || "Tasks"
                        };
                    }

                    return item;
                });
        },

        greeting() {

            const hour = new Date().getHours();

            if (hour < 12) return "Good morning";
            if (hour < 17) return "Good afternoon";

            return "Good evening";
        },

        dashboardTitle() {

            const titles = {
                "Administrator": "Executive Dashboard",
                "Rental Manager": "Rental Operations",
                "Retail Manager": "Retail Operations",
                "QC Inspector": "Quality Control Centre",
                "Tailor": "My Workspace"
            };

            return titles[this.role] || "Operations Dashboard";
        },

        dashboardSubtitle() {

            const messages = {
                "Administrator":
                    "Monitor inventory, financial recovery and operational activity.",

                "Rental Manager":
                    "Manage rental stock, garment recovery and retirement reviews.",

                "Retail Manager":
                    "Manage customer alterations and track approval progress.",

                "QC Inspector":
                    "Review assigned inspections and garment condition.",

                "Tailor":
                    "View assigned alterations and manage your work."
            };

            return messages[this.role] || "";
        },

        filteredTasks() {

            if (this.taskFilter === "All") {
                return this.tasks;
            }

            if (this.taskFilter === "Assigned") {
                return this.tasks.filter(
                    t => t.assignment_status === "Open"
                );
            }

            return this.tasks.filter(
                t => t.status === this.taskFilter
            );
        },

        recentActivity() {

            const activities = [];

            this.tasks.forEach(t => {

                activities.push({
                    title: t.subject,
                    reference: t.name,
                    status: t.status,
                    time: t.modified,
                    link: this.deskLink("task", t.name)
                });
            });

            this.alterations.forEach(a => {

                activities.push({
                    title: "Alteration - " + (a.serial_no || a.garment),
                    reference: a.name,
                    status: a.reversibility_status || "Pending",
                    time: a.modified,
                    link: this.deskLink("alteration-instruction", a.name)
                });
            });

            return activities
                .sort((a, b) => String(b.time).localeCompare(String(a.time)))
                .slice(0, 5);
        },

        currentTitle() {

            return this.navigation.find(
                item => item.id === this.page
            )?.label || "Overview";
        },



        cards() {

            const s = this.stats;

            const card = (
                label, value, description,
                color, icon, target
            ) => ({
                label,
                value: value ?? "—",
                description,
                color,
                icon,
                target
            });

            const total = card(
                "Total Garments", s.total,
                "Registered rental inventory",
                "blue", icons.garment, "garments"
            );

            const stock = card(
                "Rental Stock", s.rental_stock,
                "Normal rental warehouse stock",
                "green", icons.available, "garments"
            );

            const damage = card(
                "Damaged Garments", s.damaged,
                "Require physical inspection",
                "red", icons.warning, "insights"
            );

            const maintenance = card(
                "Maintenance", s.maintenance,
                "Maintenance warehouse",
                "amber", icons.maintenance, "garments"
            );

            const retirement = card(
                "Retirement Approved", s.retirement,
                "Lifecycle decisions",
                "purple", icons.retirement, "garments"
            );

            const assigned = card(
                "Open Assignments", s.assigned_tasks,
                "Awaiting action",
                "blue", icons.reports, "tasks"
            );

            const working = card(
                "Work In Progress", s.working,
                "Active assignments",
                "amber", icons.alteration, "tasks"
            );

            const completed = card(
                "Completed Tasks", s.completed_tasks,
                "Completed assigned work",
                "green", icons.available, "tasks"
            );

            const pending = card(
                "Pending Final QC", s.pending_review_tasks,
                "Open final inspection assignments",
                "purple", icons.warning, "tasks"
            );

            const alterations = card(
                "Alteration Requests", s.alterations,
                "Customer requests",
                "purple", icons.alteration, "alterations"
            );

            if (this.role === "Tailor") {

                return [
                    assigned,
                    working,
                    completed,

                    card(
                        "Task History",
                        this.tasks.length,
                        "All previously assigned tasks",
                        "purple", icons.reports, "tasks"
                    )
                ];
            }

            if (this.role === "QC Inspector") {

                return [
                    assigned,
                    pending,
                    damage,
                    completed
                ];
            }

            if (this.role === "Retail Manager") {

                return [
                    alterations,

                    card(
                        "Pending Approval", s.qc_pending,
                        "Awaiting reversibility decision",
                        "amber", icons.retirement, "alterations"
                    ),

                    card(
                        "QC Approved", s.qc_approved,
                        "Reversible alterations",
                        "green", icons.available, "alterations"
                    ),

                    card(
                        "QC Rejected", s.qc_rejected,
                        "Rejected alterations",
                        "red", icons.warning, "alterations"
                    )
                ];
            }

            if (this.role === "Rental Manager") {

                return [
                    total,
                    stock,

                    card(
                        "Currently Rented", s.rented,
                        "Rented-out warehouse",
                        "purple", icons.rental, "garments"
                    ),

                    maintenance,
                    damage,
                    retirement,

                    card(
                        "Pending Review", s.pending_review,
                        "Retirement decisions",
                        "amber", icons.reports, "garments"
                    ),

                    card(
                        "Exceptions", this.exceptions.length,
                        "Operational attention required",
                        "red", icons.warning, "insights"
                    )
                ];
            }

            return [
                total,
                stock,
                damage,
                retirement,
                alterations,
                assigned,
                completed,
                maintenance
            ];
        },


        distribution() {

            const colors = {
                "Rental Stock": "#0d9488",
                "Rented": "#5275da",
                "Maintenance": "#e7a135",
                "Damaged": "#e35d62",
                "Pending Review": "#a879db",
                "Retirement Approved": "#8b5cf6",
                "Seconds Sale": "#64748b",
                "Other": "#94a3b8"
            };

            const counts = {};

            this.garments.forEach(g => {

                counts[g.status] =
                    (counts[g.status] || 0) + 1;

            });

            return Object.entries(counts).map(
                ([label, value]) => ({

                    label,
                    value,
                    color: colors[label] || "#94a3b8"

                })
            );
        },


        donutStyle() {

            const total = this.garments.length;

            if (!total) {
                return "#e5e7eb";
            }

            let start = 0;

            const sections = this.distribution.map(item => {

                const end =
                    start + (item.value / total) * 100;

                const section =
                    `${item.color} ${start}% ${end}%`;

                start = end;

                return section;
            });

            return `conic-gradient(${sections.join(",")})`;
        },


        filteredGarments() {

            const keyword = this.search.trim().toLowerCase();

            return this.garments.filter(g => {

                const matchesSearch =
                    g.serial_no.toLowerCase().includes(keyword)
                    || g.item_code.toLowerCase().includes(keyword)
                    || g.warehouse.toLowerCase().includes(keyword)
                    || g.condition.toLowerCase().includes(keyword);

                const matchesStatus =
                    !this.statusFilter
                    || g.status === this.statusFilter;

                return matchesSearch && matchesStatus;
            });
        },


        visibleGarments() {

            if (this.page === "overview") {
                return this.filteredGarments.slice(0, 5);
            }

            return this.filteredGarments;
        },


        statusOptions() {

            return [
                ...new Set(this.garments.map(g => g.status))
            ];
        },


        recoveryCards() {

            if (!this.recovery) return [];

            const r = this.recovery;

            return [
                {
                    label: "Garment Cost",
                    value: this.money(r.cost)
                },
                {
                    label: "Rental Income",
                    value: this.money(r.income)
                },
                {
                    label: "Maintenance Expense",
                    value: this.money(r.expense)
                },
                {
                    label: "Net Contribution",
                    value: this.money(r.net)
                },
                {
                    label: "Remaining Recovery",
                    value: this.money(r.remaining)
                },
                {
                    label: "Contribution Margin",
                    value: this.percent(r.margin)
                }
            ];
        },


        recoveryWidth() {

            const value = this.recovery?.recovery ?? 0;

            return Math.max(0, Math.min(100, value)) + "%";
        }
    },


    watch: {

        selectedSerial() {
            this.recovery = null;
        }

    },


    
    methods: {

        alertStorageKey() {

            return "weavora_read_alerts_" + this.user;
        },


        alertKey(alert) {

            return JSON.stringify([
                alert.doctype,
                alert.reference,
                alert.type,
                alert.severity
            ]);
        },


        isAlertRead(alert) {

            return this.readAlertKeys.includes(
                this.alertKey(alert)
            );
        },


        saveReadAlerts() {

            try {

                localStorage.setItem(
                    this.alertStorageKey(),
                    JSON.stringify(this.readAlertKeys)
                );

            } catch (error) {

                console.warn(
                    "Unable to save alert preferences.",
                    error
                );
            }
        },


        restoreReadAlerts() {

            if (!this.user) return;

            try {

                const saved = JSON.parse(
                    localStorage.getItem(
                        this.alertStorageKey()
                    ) || "[]"
                );

                const activeKeys = this.alerts.map(
                    alert => this.alertKey(alert)
                );

                this.readAlertKeys = Array.isArray(saved)
                    ? saved.filter(key => activeKeys.includes(key))
                    : [];

                this.saveReadAlerts();

            } catch (error) {

                this.readAlertKeys = [];
            }
        },


        markAlertRead(alert) {

            const key = this.alertKey(alert);

            if (!this.readAlertKeys.includes(key)) {

                this.readAlertKeys.push(key);

                this.saveReadAlerts();
            }
        },


        markAlertUnread(alert) {

            const key = this.alertKey(alert);

            this.readAlertKeys = this.readAlertKeys.filter(
                item => item !== key
            );

            this.saveReadAlerts();
        },


        markAllAlertsRead() {

            this.readAlertKeys = this.alerts.map(
                alert => this.alertKey(alert)
            );

            this.saveReadAlerts();
        },



        openAlertCentre() {

            this.alertFilter = "All";

            const dialog = this.$refs.alertDialog;

            if (dialog && !dialog.open) {
                dialog.showModal();
            }
        },


        closeAlertCentre() {

            this.$refs.alertDialog?.close();
        },


        openAlertGarment(serial) {

            const garment = this.garments.find(
                g => g.serial_no === serial
            );

            if (!garment) {

                window.alert(
                    "Garment unavailable or access restricted."
                );

                return;
            }

            this.closeAlertCentre();

            this.viewGarment(garment);
        },


        openAlertRecord(alert) {

            if (alert.doctype === "Serial No") {

                this.openAlertGarment(alert.reference);

                return;
            }

            if (alert.doctype === "Inventory") {

                this.closeAlertCentre();

                this.navigate("garments");

                this.search = "Not Assessed";

                this.statusFilter = "Rental Stock";

                return;
            }

            const routes = {

                "Sales Invoice":
                    "/desk/accounts/sales-invoice/",

                "Task":
                    "/desk/projects/task/",

                "Alteration Instruction":
                    "/desk/weavora-apparels/alteration-instruction/"

            };

            const route = routes[alert.doctype];

            if (route) {

                window.open(
                    route + encodeURIComponent(alert.reference),
                    "_blank",
                    "noopener,noreferrer"
                );
            }
        },



        async loadGarmentTimeline(serial) {

            const requestId = ++this.timelineRequestId;

            this.timelineEvents = [];
            this.timelineError = "";
            this.timelineLoading = true;

            try {

                const data = await this.api(
                    "weavora_apparels.smart_roles.garment_timeline",
                    {
                        serial_no: serial
                    }
                );

                if (
                    requestId === this.timelineRequestId &&
                    this.selectedGarment?.serial_no === serial
                ) {

                    this.timelineEvents = data.events || [];
                }

            } catch (error) {

                if (requestId === this.timelineRequestId) {
                    this.timelineError = error.message;
                }

            } finally {

                if (requestId === this.timelineRequestId) {
                    this.timelineLoading = false;
                }
            }
        },


        timelineIcon(category) {

            const symbols = {

                registration: "✓",
                stock: "↔",
                rental: "↗",
                maintenance: "⚙",
                retirement: "◆",
                invoice: "₹",
                alteration: "✂",
                qc: "✓"

            };

            return symbols[category] || "•";
        },


        timelineDate(event) {

            if (!event.date) return "Date unavailable";

            const value = event.date.split(".")[0];

            const date = new Date(
                value.replace(" ", "T")
            );

            if (Number.isNaN(date.getTime())) {
                return value;
            }

            const options = {
                day: "2-digit",
                month: "short",
                year: "numeric"
            };

            if (
                event.title !== "Alteration Completed"
                || !value.endsWith("00:00:00")
            ) {

                options.hour = "2-digit";
                options.minute = "2-digit";
                options.hour12 = true;
            }

            return date.toLocaleString("en-IN", options);
        },


        timelineLink(event) {

            const routes = {

                "Serial No":
                    "/desk/stock/serial-no/",

                "Stock Entry":
                    "/desk/stock/stock-entry/",

                "Sales Invoice":
                    "/desk/accounts/sales-invoice/",

                "Task":
                    "/desk/projects/task/",

                "Alteration Instruction":
                    "/desk/weavora-apparels/alteration-instruction/",

                "Quality Inspection":
                    "/desk/stock/quality-inspection/"

            };

            if (!routes[event.doctype] || !event.reference) {
                return "";
            }

            return routes[event.doctype]
                + encodeURIComponent(event.reference);
        },



        openGlobalSearch() {

            const dialog = this.$refs.globalDialog;

            if (!dialog || !this.loaded) return;

            this.globalQuery = "";
            this.globalResults = [];
            this.globalError = "";
            this.globalIndex = 0;
            this.globalLoading = false;

            clearTimeout(this.globalTimer);

            this.globalRequestId++;

            if (!dialog.open) {
                dialog.showModal();
            }

            this.$nextTick(() => {
                this.$refs.globalInput?.focus();
            });
        },


        closeGlobalSearch() {

            clearTimeout(this.globalTimer);

            this.globalRequestId++;

            this.globalLoading = false;

            this.$refs.globalDialog?.close();
        },


        queueGlobalSearch() {

            clearTimeout(this.globalTimer);

            const query = this.globalQuery.trim();

            const requestId = ++this.globalRequestId;

            this.globalIndex = 0;
            this.globalError = "";
            this.globalResults = [];

            if (query.length < 2) {

                this.globalLoading = false;
                return;
            }

            this.globalLoading = true;

            this.globalTimer = setTimeout(async () => {

                try {

                    const results = await this.api(
                        "weavora_apparels.smart_roles.global_search",
                        { query: query }
                    );

                    if (requestId === this.globalRequestId) {
                        this.globalResults = results || [];
                    }

                } catch (error) {

                    if (requestId === this.globalRequestId) {
                        this.globalError = error.message;
                    }

                } finally {

                    if (requestId === this.globalRequestId) {
                        this.globalLoading = false;
                    }
                }

            }, 300);
        },


        moveGlobalSelection(direction) {

            const count = this.globalResults.length;

            if (!count) return;

            this.globalIndex = (
                this.globalIndex + direction + count
            ) % count;

            this.$nextTick(() => {

                document.getElementById(
                    "global-result-" + this.globalIndex
                )?.scrollIntoView({
                    block: "nearest"
                });
            });
        },


        openSelectedResult() {

            const result = this.globalResults[this.globalIndex];

            if (result) {
                this.openGlobalResult(result);
            }
        },


        openGlobalResult(result) {

            if (result.category === "Garments") {

                const garment = this.garments.find(
                    g => g.serial_no === result.name
                );

                if (!garment) {

                    this.globalError =
                        "Record unavailable. Refresh the dashboard.";

                    return;
                }

                this.closeGlobalSearch();

                this.viewGarment(garment);

                return;
            }

            if (
                result.route &&
                result.route.startsWith("/desk/")
            ) {

                const url =
                    result.route + encodeURIComponent(result.name);

                window.open(
                    url,
                    "_blank",
                    "noopener,noreferrer"
                );

                this.closeGlobalSearch();
            }
        },


        searchCategoryIcon(category) {

            const labels = {

                "Garments": "G",
                "Customers": "C",
                "Rental Invoices": "₹",
                "Rental Orders": "SO",
                "Alterations": "A",
                "Tasks": "T"
            };

            return labels[category] || "•";
        },


        searchCategoryColor(category) {

            const colors = {

                "Garments": "blue",
                "Customers": "green",
                "Rental Invoices": "amber",
                "Rental Orders": "teal",
                "Alterations": "purple",
                "Tasks": "grey"
            };

            return colors[category] || "grey";
        },



        
async logout() {

    if (!window.confirm(
        "Are you sure you want to log out?"
    )) {
        return;
    }

    try {

        const token = document.querySelector(
            'meta[name="csrf-token"]'
        ).content;

        const response = await fetch(
            "/api/method/logout",
            {
                method: "POST",
                credentials: "same-origin",

                headers: {
                    "Accept": "application/json",
                    "X-Frappe-CSRF-Token": token
                }
            }
        );

        if (!response.ok) {

            console.error(
                "Logout error:",
                response.status,
                await response.text()
            );

            window.alert(
                "Logout failed. HTTP status: " + response.status
            );

            return;
        }

        clearInterval(this.refreshTimer);

        window.location.replace(
            "/login?redirect-to=/smartops"
        );

    } catch (error) {

        console.error("Logout failed:", error);

        window.alert(error.message);
    }
},

        async api(method, args = {}) {

            const token = document.querySelector(
                'meta[name="csrf-token"]'
            )?.content;

            const response = await fetch(
                "/api/method/" + method,
                {
                    method: "POST",

                    credentials: "same-origin",

                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json",
                        "X-Frappe-CSRF-Token": token
                    },

                    body: JSON.stringify(args)
                }
            );

            const result = await response.json();

            if (!response.ok || result.exc) {

                let message = "Unable to complete the request.";

                try {

                    const messages = JSON.parse(
                        result._server_messages || "[]"
                    );

                    if (messages.length) {

                        const last = messages[messages.length - 1];

                        message = typeof last === "string"
                            ? JSON.parse(last).message
                            : last.message;
                    }

                } catch (e) {

                    message = "ERPNext request failed.";
                }

                if (response.status === 403 && !result._server_messages) {
                    message = "Permission denied or session expired.";
                }

                throw new Error(message);
            }

            return result.message;
        },


        // Dashboard



        async loadDashboard(silent = false) {

            if (this.refreshing) return;

            this.refreshing = true;

            if (silent !== true) {
                this.loading = true;
                this.error = "";
            }

            try {

                const data = await this.api(
                    "weavora_apparels.smart_roles.get_workspace"
                );

                this.user = data.user;
                this.fullName = data.full_name || data.user;
                this.role = data.role;
                this.modules = data.modules || [];

                this.company = data.company;

                this.stats = data.stats;
                this.garments = data.garments;
                
                this.exceptions = data.exceptions || [];
                
                this.alerts = data.alerts || [];

                this.restoreReadAlerts();
    
    

                this.tasks = data.tasks || [];
                this.alterations = data.alterations || [];

                this.aiConfigured = data.ai_configured;

                this.lastUpdated = new Date().toLocaleTimeString(
                    "en-IN",
                    {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit"
                    }
                );

                if (!(this.modules || []).includes(this.page)) {
                    this.page = "overview";
                }

                this.loaded = true;

                if (this.error.startsWith("Live refresh failed")) {
                    this.error = "";
                }

            } catch (err) {

                this.error = silent === true
                    ? "Live refresh failed. Showing previous data."
                    : err.message;

                console.error(err);

            } finally {

                this.loading = false;
                this.refreshing = false;
            }
        },


        openCard(card) {

            if (!(this.modules || []).includes(card.target)) return;

            this.navigate(card.target);

            const filters = {
                "Rental Stock": "Rental Stock",
                "Currently Rented": "Rented",
                "Maintenance": "Maintenance",
                "Pending Review": "Pending Review"
            };

            if (filters[card.label]) {
                this.statusFilter = filters[card.label];
            }

            if (card.label === "Open Assignments") {
                this.taskFilter = "Assigned";
            }

            if (card.label === "Completed Tasks") {
                this.taskFilter = "Completed";
            }

            if (card.label === "Work In Progress") {
                this.taskFilter = "Working";
            }

            if (card.label === "Pending Final QC") {
                this.taskFilter = "Pending Review";
            }
        },


        formatDate(value) {

            if (!value) return "—";

            const date = new Date(value.replace(" ", "T"));

            if (Number.isNaN(date.getTime())) {
                return value;
            }

            return date.toLocaleString("en-IN", {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit"
            });
        },


        // Navigation

        navigate(page) {

            if (!(this.modules || []).includes(page)) return;

            this.taskFilter = "All";

            this.page = page;
            this.sidebarOpen = false;
            this.error = "";

            this.search = "";
            this.statusFilter = "";

            if (page === "alterations") {
                this.loadAlterations();
            }

            window.scrollTo({
                top: 0,
                behavior: "auto"
            });
        },


        // Garment information

        

        viewGarment(garment) {

            this.selectedGarment = garment;

            this.loadGarmentTimeline(
                garment.serial_no
            );
        }

,


        async openRecovery(serial) {

            this.selectedGarment = null;

            this.navigate("rental");

            this.selectedSerial = serial;

            await this.$nextTick();

            this.loadRecovery();
        },


        // Financial recovery

        async loadRecovery() {

            if (!this.selectedSerial) {

                this.error = "Please select a garment.";
                return;
            }

            this.error = "";
            this.recoveryLoading = true;
            this.recovery = null;

            const serial = this.selectedSerial;

            try {

                const data = await this.api(
                    "weavora_apparels.smart_api.rental_recovery",
                    {
                        serial_no: serial
                    }
                );

                if (this.selectedSerial === serial) {
                    this.recovery = data;
                }

            } catch (err) {

                this.error = err.message;

            } finally {

                this.recoveryLoading = false;
            }
        },


        // Gemini alteration assistant

        async generateInstructions() {

            const request = this.customerRequest.trim();

            if (!request) {

                this.error = "Enter a customer request.";
                return;
            }

            this.generating = true;
            this.error = "";
            this.instructions = "";
            this.confirmed = false;

            try {

                if (!this.aiConfigured) {
                    throw new Error("Gemini is not configured.");
                }

                const result = await this.api(
                    "weavora_apparels.weavora_apparels.doctype.alteration_instruction.alteration_instruction.generate_instructions",
                    {
                        customer_request: request
                    }
                );

                if (this.customerRequest.trim() === request) {
                    this.instructions = result;
                }

            } catch (err) {

                this.error =
                    "Live AI generation unavailable. " + err.message;

            } finally {

                this.generating = false;
            }
        },


        resetInstructions() {

            this.instructions = "";
            this.confirmed = false;
        },


        async copyInstructions() {

            if (!this.confirmed || !this.instructions.trim()) {
                return;
            }

            try {

                await navigator.clipboard.writeText(
                    this.instructions
                );

                window.alert(
                    "Reviewed instructions copied successfully."
                );

            } catch (err) {

                this.error =
                    "Clipboard unavailable. Select and copy manually.";
            }
        },


        async loadAlterations() {

            this.error = "";

            try {

                this.alterations = await this.api(
                    "weavora_apparels.smart_api.get_alterations"
                );

            } catch (err) {

                this.error = err.message;
            }
        },


        // Expiration and financial review

        async loadReport() {

            this.error = "";
            this.reportLoading = true;
            this.reportRows = [];

            try {

                const rows = [];

                for (const garment of this.garments) {

                    const result = await this.api(
                        "weavora_apparels.smart_api.rental_recovery",
                        {
                            serial_no: garment.serial_no
                        }
                    );

                    const financial =
                        result.expense > result.income;

                    const physical = [
                        "Severely Damaged",
                        "Irreparable"
                    ].includes(garment.condition);

                    let review = "None";

                    if (financial && physical) {
                        review = "Combined";
                    } else if (financial) {
                        review = "Financial";
                    } else if (physical) {
                        review = "Physical";
                    }

                    rows.push({

                        serial_no: garment.serial_no,
                        income: result.income,
                        expense: result.expense,
                        net: result.net,
                        condition: garment.condition,
                        review: review

                    });
                }

                this.reportRows = rows;

            } catch (err) {

                this.error = err.message;

            } finally {

                this.reportLoading = false;
            }
        },


        // Formatting helpers

        money(value) {

            if (value === null || value === undefined) {
                return "—";
            }

            return new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: "INR",
                maximumFractionDigits: 2,
                minimumFractionDigits: 0
            }).format(value);
        },


        percent(value) {

            if (value === null || value === undefined) {
                return "—";
            }

            return Number(value).toFixed(2) + "%";
        },


        badgeClass(status) {

            const colors = {

                "Rental Stock": "green",
                "Available": "green",
                "Approved": "green",
                "Recovered": "green",
                "Completed": "green",
                "None": "green",

                "Rented": "blue",
                "Low": "blue",

                "Maintenance": "amber",
                "Pending": "amber",
                "Pending Review": "amber",
                "Unrecovered": "amber",
                "Medium": "amber",
                "Financial": "amber",
                "Check cost": "amber",

                "Damaged": "red",
                "Rejected": "red",
                "High": "red",
                "Physical": "red",
                "Combined": "red",

                "Retirement Approved": "purple",
                "Seconds Sale": "grey"
            };

            return colors[status] || "grey";
        },


        deskLink(doctype, name) {

            const routes = {

                "task": "/desk/projects/task/",

                "alteration-instruction":
                    "/desk/weavora-apparels/alteration-instruction/"
            };

            return routes[doctype] + encodeURIComponent(name);
        }

    },


    
        beforeUnmount() {

            clearTimeout(this.globalTimer);

            document.removeEventListener(
                "keydown",
                this.globalShortcut
            );

        

        clearInterval(this.refreshTimer);

    },

    
    mounted() {

        this.globalShortcut = event => {

            if (
                (event.ctrlKey || event.metaKey)
                && event.key.toLowerCase() === "k"
            ) {

                event.preventDefault();
                this.openGlobalSearch();
            }
        };

        document.addEventListener(
            "keydown",
            this.globalShortcut
        );

    

        this.loadDashboard();

        this.refreshTimer = setInterval(() => {

            if (
                !document.hidden &&
                !this.loading &&
                !this.generating &&
                !this.reportLoading
            ) {
                this.loadDashboard(true);
            }

        }, 30000);

        document.addEventListener("keydown", event => {

            if (event.key === "Escape") {

                this.selectedGarment = null;
                this.sidebarOpen = false;
            }
        });
    }

}).mount("#app");

