/**
 * Enterprise Manufacturing Management System (EMMS)
 * Master Client-Side Controller & Database Simulator
 */

// ================= DATABASE SEED DATA =================
const DEFAULT_PRODUCTS = [
    { id: "comp-cpu", name: "Intel Core i7 CPU", type: "purchased", category: "Silicon", minStock: 200, unitCost: 220 },
    { id: "comp-ram", name: "16GB LPDDR5 RAM", type: "purchased", category: "Silicon", minStock: 300, unitCost: 45 },
    { id: "comp-ssd", name: "512GB NVMe SSD", type: "purchased", category: "Silicon", minStock: 300, unitCost: 65 },
    { id: "comp-display", name: "15.6\" IPS Panel", type: "purchased", category: "Display", minStock: 150, unitCost: 110 },
    { id: "comp-keyboard", name: "US Backlit Keyboard", type: "purchased", category: "Peripherals", minStock: 200, unitCost: 25 },
    { id: "comp-battery-cells", name: "Battery cells (60Wh)", type: "purchased", category: "Power", minStock: 500, unitCost: 35 },
    { id: "comp-wifi", name: "Intel Wi-Fi 6 AX201", type: "purchased", category: "Silicon", minStock: 250, unitCost: 15 },
    { id: "comp-chassis", name: "Metal Chassis", type: "manufactured", category: "Mechanical", minStock: 100, unitCost: 75 },
    { id: "comp-heatsink", name: "Copper Heat Sink", type: "manufactured", category: "Thermal", minStock: 150, unitCost: 25 },
    { id: "comp-housing", name: "Battery Polycarbonate Housing", type: "manufactured", category: "Mechanical", minStock: 200, unitCost: 25 },
    { id: "prod-laptop", name: "Finished Enterprise Laptop", type: "finished", category: "System", minStock: 50, unitCost: 640 }
];

const DEFAULT_SUPPLIERS = [
    { id: "intel", name: "Intel Corp", components: ["comp-cpu", "comp-wifi"], score: 98, leadTimeDays: 5 },
    { id: "samsung", name: "Samsung Electronics", components: ["comp-ram", "comp-ssd"], score: 96, leadTimeDays: 4 },
    { id: "lg-display", name: "LG Display Co", components: ["comp-display"], score: 94, leadTimeDays: 7 },
    { id: "keytronic", name: "KeyTronic Corp", components: ["comp-keyboard"], score: 90, leadTimeDays: 6 },
    { id: "simplo", name: "Simplo Technology", components: ["comp-battery-cells"], score: 92, leadTimeDays: 5 }
];

const DEFAULT_INVENTORY = {
    // Sourced raw materials for internal manufacturing
    "raw-aluminum": 1200, // units of raw metal sheet
    "raw-copper": 800, // units of raw copper plate
    "raw-plastic": 1500, // units of plastic resin granules
    
    // Purchased components
    "comp-cpu": 450,
    "comp-ram": 600,
    "comp-ssd": 15, // intentionally low to trigger alerts / procurement demo
    "comp-display": 120,
    "comp-keyboard": 220,
    "comp-battery-cells": 50, // intentionally low
    "comp-wifi": 300,
    
    // Manufactured parts
    "comp-chassis": 80,
    "comp-heatsink": 140,
    "comp-housing": 190,
    
    // Finished goods
    "prod-laptop": 42
};

const DEFAULT_RFQS = [
    {
        id: "RFQ-2026-001",
        customerName: "ABC Tech Corp",
        specs: { cpu: "Intel Core i7", ram: "16GB", ssd: "512GB", display: "15.6\" IPS", keyboard: "Backlit US", battery: "60Wh", wifi: "Wi-Fi 6", chassisColor: "Titanium Gray" },
        qty: 100,
        specDocName: "specs_rev1.pdf",
        status: "Quoted",
        feasibility: { feasible: true, mfgCost: 125, procurementCost: 515, deliveryTimeDays: 14, notes: "Fully feasible using existing CNC and supplier lines." },
        quote: { unitPrice: 799, totalCost: 79900, expiryDate: "2026-08-14" },
        created: "2026-07-14T10:15:00Z"
    },
    {
        id: "RFQ-2026-002",
        customerName: "Delta Logistics",
        specs: { cpu: "Intel Core i5", ram: "8GB", ssd: "256GB", display: "15.6\" IPS", keyboard: "Standard US", battery: "60Wh", wifi: "Wi-Fi 6", chassisColor: "Platinium Silver" },
        qty: 250,
        specDocName: "delta_spec_v3.zip",
        status: "Pending Review",
        created: "2026-07-14T22:30:00Z"
    }
];

// ================= STATE CONTROLLER =================
let db = {};
let currentRole = "admin";
let activeTabs = {
    admin: "sys-overview",
    customer: "cust-rfq-submit",
    estimator: "est-pending",
    procurement: "proc-buy-ops",
    supplier: "supp-po-inbox",
    manufacturing: "mfg-planning",
    quality: "qa-inspections"
};
let currentSupplierPortalId = "intel";
let activeWorkflowRfqId = "";
let selectedJsonFile = "users.json";

// Simulation Variable
let simTimer = null;
let simStepIndex = 0;
let activeSimRfqId = "";

// Chart global instance
let inventoryChart = null;

// ================= ENGINE INITS =================
document.addEventListener("DOMContentLoaded", () => {
    initDatabase();
    switchRole("admin");
    updateUI();
    initCharts();
    
    // Check if Lucide icons initialized
    if (window.lucide) {
        window.lucide.createIcons();
    }
    
    // Simulate background infrastructure shifts
    setInterval(simulateBackgroundInfrastructure, 4000);
});

// Seed DB from LocalStorage
function initDatabase() {
    const keys = ["users", "products", "rfqs", "purchaseOrders", "suppliers", "inventory", "manufacturing", "assembly", "quality", "invoices", "shipments", "notifications", "auditLogs", "activeMQ", "redis"];
    
    keys.forEach(key => {
        const stored = localStorage.getItem(`emms_${key}`);
        if (stored) {
            db[key] = JSON.parse(stored);
        } else {
            // Seed defaults
            if (key === "users") {
                db[key] = [
                    { username: "admin", role: "admin", name: "System Administrator" },
                    { username: "customer", role: "customer", name: "ABC Tech Customer" },
                    { username: "estimator", role: "estimator", name: "Technical Cost Estimator" },
                    { username: "procurement", role: "procurement", name: "Global Sourcing Lead" },
                    { username: "supplier", role: "supplier", name: "External Supplier Partner" },
                    { username: "mfg_ops", role: "manufacturing", name: "Production Floor Director" },
                    { username: "qa_ops", role: "quality", name: "QA & Logistics Manager" }
                ];
            } else if (key === "products") {
                db[key] = DEFAULT_PRODUCTS;
            } else if (key === "rfqs") {
                db[key] = DEFAULT_RFQS;
            } else if (key === "suppliers") {
                db[key] = DEFAULT_SUPPLIERS;
            } else if (key === "inventory") {
                db[key] = DEFAULT_INVENTORY;
            } else if (key === "purchaseOrders") {
                db[key] = [];
            } else if (key === "manufacturing") {
                db[key] = [];
            } else if (key === "assembly") {
                db[key] = [];
            } else if (key === "quality") {
                db[key] = [];
            } else if (key === "invoices") {
                db[key] = [];
            } else if (key === "shipments") {
                db[key] = [];
            } else if (key === "notifications") {
                db[key] = [
                    { time: new Date(Date.now() - 3600000).toISOString(), title: "ActiveMQ", text: "Topic consumer 'TechnicalEstimatorConsumer' listening on 'RFQ Queue'", type: "info" },
                    { time: new Date(Date.now() - 1800000).toISOString(), title: "Redis Cache", text: "Cached inventory stocks map loaded. Size: 11 keys", type: "success" },
                    { time: new Date().toISOString(), title: "System Initialised", text: "EMMS ERP Suite fully synced with JSON local tables.", type: "info" }
                ];
            } else if (key === "auditLogs") {
                db[key] = [
                    { timestamp: new Date().toISOString(), user: "SYSTEM", role: "system", action: "BOOT_STRAP", details: "All JSON flat file databases compiled." }
                ];
            } else if (key === "activeMQ") {
                db[key] = {
                    "RFQ Queue": 0,
                    "Purchase Order Queue": 0,
                    "Manufacturing Queue": 0,
                    "Assembly Queue": 0,
                    "Quality Queue": 0,
                    "Finance Queue": 0,
                    "Notification Queue": 0
                };
            } else if (key === "redis") {
                db[key] = {
                    hits: 2489,
                    misses: 45,
                    keys: ["inventory:all", "supplier:bids", "user:sessions", "kpis:dashboard"]
                };
            }
            saveDb(key);
        }
    });
}

function saveDb(key) {
    localStorage.setItem(`emms_${key}`, JSON.stringify(db[key]));
}

function resetDatabase() {
    if (confirm("Are you sure you want to wipe local simulation data and restore default EMMS datasets?")) {
        localStorage.clear();
        if (simTimer) {
            clearInterval(simTimer);
            simTimer = null;
            document.getElementById("simText").innerText = "Auto Demo Workflow";
            document.getElementById("btnRunSim").classList.remove("sim-running");
            document.getElementById("simIcon").setAttribute("data-lucide", "play");
            if (window.lucide) window.lucide.createIcons();
        }
        initDatabase();
        showToast("Database Reset", "All JSON files refreshed to initial state.", "success");
        logAudit("SYSTEM", "system", "RESET_DATABASE", "All localStorage JSON entries initialized to defaults.");
        updateUI();
        updateCharts();
        switchRole(currentRole);
        loadJsonFile(selectedJsonFile);
    }
}

// ================= ROLE & ROUTING SWITCHES =================
function switchRole(roleId) {
    currentRole = roleId;
    
    // Update active dropdown selector & badge indicators
    document.getElementById("roleSelector").value = roleId;
    document.getElementById("roleBadgeName").innerText = document.querySelector(`#roleSelector option[value="${roleId}"]`).innerText;
    
    const colors = {
        admin: "#3b82f6", customer: "#ec4899", estimator: "#6366f1",
        procurement: "#14b8a6", supplier: "#f59e0b", manufacturing: "#ef4444",
        quality: "#10b981"
    };
    document.getElementById("roleBadgeDot").style.backgroundColor = colors[roleId];
    
    // Switch navigation elements
    renderNavigation(roleId);
    
    // Switch visible main panel
    document.querySelectorAll(".role-panel").forEach(p => p.classList.remove("active-panel"));
    document.getElementById(`panel-${roleId}`).classList.add("active-panel");
    
    // Set Header label
    document.getElementById("pageHeaderTitle").innerText = document.querySelector(`#roleSelector option[value="${roleId}"]`).innerText + " Dashboard";
    
    // Restore or set active tab
    switchTab(roleId, activeTabs[roleId]);
    
    updateUI();
    if (window.lucide) window.lucide.createIcons();
}

function renderNavigation(role) {
    const navList = document.getElementById("sidebarNavList");
    navList.innerHTML = "";
    
    let items = [];
    if (role === "admin") {
        document.getElementById("navGroupTitle").innerText = "ADMIN PORTAL";
        items = [
            { id: "sys-overview", name: "System Dashboard", icon: "activity" },
            { id: "sys-db", name: "JSON Flat Files", icon: "database" },
            { id: "sys-logs", name: "System Audit Trail", icon: "list" },
            { id: "sys-queues", name: "MQ & Cache Monitors", icon: "server" }
        ];
    } else if (role === "customer") {
        document.getElementById("navGroupTitle").innerText = "CUSTOMER PORTAL";
        items = [
            { id: "cust-rfq-submit", name: "Submit RFQ Request", icon: "send" },
            { id: "cust-rfq-list", name: "Quotes & Approvals", icon: "check-circle" },
            { id: "cust-orders", name: "Track Orders & Shipments", icon: "package" }
        ];
    } else if (role === "estimator") {
        document.getElementById("navGroupTitle").innerText = "TECHNICAL ESTIMATION";
        items = [
            { id: "est-pending", name: "Pending RFQ Inbox", icon: "clock" },
            { id: "est-completed", name: "Calculated Quotes", icon: "thumbs-up" }
        ];
    } else if (role === "procurement") {
        document.getElementById("navGroupTitle").innerText = "SUPPLY & PROCUREMENT";
        items = [
            { id: "proc-buy-ops", name: "Procurement Planner", icon: "shopping-cart" },
            { id: "proc-workspace", name: "Interactive Workspace", icon: "activity" },
            { id: "proc-po-list", name: "Active Purchase Orders", icon: "file-text" }
        ];
    } else if (role === "supplier") {
        document.getElementById("navGroupTitle").innerText = "SUPPLIER EXTRANET";
        items = [
            { id: "supp-po-inbox", name: "PO Orders Inbox", icon: "mail" },
            { id: "supp-mfg-logistics", name: "Sourcing & Logistics", icon: "truck" }
        ];
    } else if (role === "manufacturing") {
        document.getElementById("navGroupTitle").innerText = "MANUFACTURING SHOPFLOOR";
        items = [
            { id: "mfg-planning", name: "Operations Planning", icon: "calendar" },
            { id: "mfg-floor", name: "Floor Workstations", icon: "cpu" }
        ];
    } else if (role === "quality") {
        document.getElementById("navGroupTitle").innerText = "QA, ASSEMBLY & LOGISTICS";
        items = [
            { id: "qa-inspections", name: "Incoming & Parts QA", icon: "shield-check" },
            { id: "qa-assembly", name: "Assembly Line", icon: "settings" },
            { id: "qa-inventory", name: "Inventory Ledger", icon: "package" },
            { id: "qa-finance-ship", name: "Invoicing & Logistics", icon: "file-check" }
        ];
    }
    
    items.forEach(it => {
        const li = document.createElement("li");
        li.className = `nav-item ${it.id === activeTabs[role] ? 'active' : ''}`;
        li.setAttribute("onclick", `switchTab('${role}', '${it.id}')`);
        li.innerHTML = `<i data-lucide="${it.icon}"></i> <span>${it.name}</span>`;
        navList.appendChild(li);
    });
}

function switchTab(role, tabId) {
    activeTabs[role] = tabId;
    
    // Highlight sidebar nav item
    document.querySelectorAll("#sidebarNavList .nav-item").forEach((el, index) => {
        el.classList.remove("active");
    });
    
    // Highlight role panel specific tabs if any
    const panel = document.getElementById(`panel-${role}`);
    const tabButtons = panel.querySelectorAll(".screen-tabs .screen-tab");
    const tabPanes = panel.querySelectorAll(".tab-content-pane");
    
    tabButtons.forEach(btn => {
        btn.classList.remove("active");
        if (btn.getAttribute("onclick").includes(`'${tabId}'`)) {
            btn.classList.add("active");
        }
    });
    
    tabPanes.forEach(pane => {
        pane.classList.remove("active-pane");
    });
    
    const activePane = document.getElementById(`${role}-tab-${tabId}`);
    if (activePane) activePane.classList.add("active-pane");
    
    // Re-highlight active sidebar navigation
    renderNavigation(role);
    
    if (window.lucide) window.lucide.createIcons();
    
    if (tabId === "sys-db") {
        loadJsonFile(selectedJsonFile);
    }
    
    if (role === "procurement" && tabId === "proc-workspace") {
        loadProcurementWizardOrder(procWizardState.activeOrderId);
    }
}

// Special wrapper functions for standard HTML actions
function switchAdminTab(id) { switchTab('admin', id); }
function switchCustomerTab(id) { switchTab('customer', id); }
function switchEstimatorTab(id) { switchTab('estimator', id); }
function switchProcurementTab(id) { switchTab('procurement', id); }
function switchSupplierTab(id) { switchTab('supplier', id); }
function switchManufacturingTab(id) { switchTab('manufacturing', id); }
function switchQualityTab(id) { switchTab('quality', id); }

function toggleSidebar() {
    const sb = document.getElementById("sidebar");
    const container = document.getElementById("appContainer");
    sb.classList.toggle("collapsed");
    container.classList.toggle("sidebar-collapsed");
}

// ================= DATA RENDERING ENGINE =================
function updateUI() {
    renderKPIs();
    renderCustomerQuotes();
    renderCustomerOrders();
    renderEstimatorPending();
    renderEstimatorCompleted();
    renderProcurementPlanners();
    renderProcurementPOs();
    renderSupplierPortal();
    renderManufacturingPlanning();
    renderManufacturingExecution();
    renderQualityInspections();
    renderQualityAssembly();
    renderQualityInventory();
    renderQualityFinanceAndShipping();
    renderSystemLogs();
    renderAdminWorkflows();
    renderActiveMQRedisMonitors();
    
    // Keep notifications bell tag updated
    document.getElementById("notificationBadge").innerText = db.notifications.length;
}

function renderKPIs() {
    // Admin KPIs
    document.getElementById("adminKpiRfqs").innerText = db.rfqs.length;
    
    const completedOrders = db.rfqs.filter(r => r.status === "DELIVERED");
    const rev = completedOrders.reduce((sum, item) => sum + (item.quote ? item.quote.totalCost : 0), 0);
    document.getElementById("adminKpiRevenue").innerText = "$" + rev.toLocaleString();
    
    const activeOrders = db.rfqs.filter(r => ["QUOTE_APPROVED", "PROCURE_PO_ISSUED", "SUPPLIER_ACCEPTED", "SUPPLIER_SHIPPED", "INCOMING_QC_PASSED", "MFG_PLANNED", "MFG_EXECUTION_DONE", "MFG_QC_PASSED", "READY_FOR_ASSEMBLY", "ASSEMBLED", "FINAL_QC_PASSED", "INVOICED", "SHIPPED"].includes(r.status));
    document.getElementById("adminKpiOrders").innerText = activeOrders.length;
    
    // Inventory value calculation
    let invVal = 0;
    Object.keys(db.inventory).forEach(key => {
        const prod = db.products.find(p => p.id === key);
        const cost = prod ? prod.unitCost : 10; // default raw material cost estimate
        invVal += db.inventory[key] * cost;
    });
    document.getElementById("adminKpiInventory").innerText = "$" + invVal.toLocaleString();
    
    let lowStockCount = 0;
    db.products.forEach(p => {
        if (db.inventory[p.id] !== undefined && db.inventory[p.id] < p.minStock) {
            lowStockCount++;
        }
    });
    document.getElementById("adminLowStockCount").innerText = `${lowStockCount} items`;
    
    let pendingQA = db.rfqs.filter(r => ["SUPPLIER_SHIPPED", "MFG_EXECUTION_DONE", "ASSEMBLED"].includes(r.status)).length;
    document.getElementById("adminPendingActions").innerText = `${pendingQA} pending`;

    // Customer KPIs
    document.getElementById("custKpiRfqs").innerText = db.rfqs.length;
    document.getElementById("custKpiQuotes").innerText = db.rfqs.filter(r => r.status === "Quoted").length;
    document.getElementById("custKpiOrders").innerText = db.rfqs.filter(r => !["Pending Review", "Quoted", "Rejected"].includes(r.status)).length;

    // Estimator KPIs
    document.getElementById("estimKpiPending").innerText = db.rfqs.filter(r => r.status === "Pending Review").length;
    document.getElementById("estimKpiDone").innerText = db.rfqs.filter(r => !["Pending Review"].includes(r.status)).length;

    // Procurement KPIs
    document.getElementById("procKpiPendingBuy").innerText = db.rfqs.filter(r => r.status === "QUOTE_APPROVED").length;
    document.getElementById("procKpiPOs").innerText = db.purchaseOrders.length;
    document.getElementById("procKpiDeliveries").innerText = db.purchaseOrders.filter(po => ["Sent", "Accepted", "Manufacturing", "Shipped"].includes(po.status)).length;

    // Supplier KPIs
    const supplierPOList = db.purchaseOrders.filter(po => {
        const s = db.suppliers.find(sup => sup.id === currentSupplierPortalId);
        return s && s.components.includes(po.componentId);
    });
    document.getElementById("suppKpiReceived").innerText = supplierPOList.length;
    document.getElementById("suppKpiMfg").innerText = supplierPOList.filter(po => po.status === "Manufacturing").length;
    document.getElementById("suppKpiShipped").innerText = supplierPOList.filter(po => ["Shipped", "Delivered", "QC Checked"].includes(po.status)).length;

    // Manufacturing KPIs
    document.getElementById("mfgKpiNew").innerText = db.rfqs.filter(r => r.status === "QUOTE_APPROVED").length;
    document.getElementById("mfgKpiActive").innerText = db.manufacturing.filter(m => m.status === "In Production").length;

    // Quality KPIs
    // Pending inspections includes supplier deliveries waiting for QC and internal manufactured sample parts waiting for QC
    const incomingQcCount = db.purchaseOrders.filter(po => po.status === "Shipped").length;
    const internalQcCount = db.manufacturing.filter(m => m.status === "Sample Product Created").length;
    const finalAssemblyQcCount = db.rfqs.filter(r => r.status === "ASSEMBLED").length;
    document.getElementById("qaKpiInspections").innerText = incomingQcCount + internalQcCount + finalAssemblyQcCount;
    
    document.getElementById("qaKpiAssembly").innerText = db.rfqs.filter(r => ["INCOMING_QC_PASSED", "MFG_QC_PASSED", "READY_FOR_ASSEMBLY"].includes(r.status)).length;
    document.getElementById("qaKpiInvoices").innerText = db.invoices.length;
}

// ---------------- 2. CUSTOMER RENDERERS ----------------
function renderCustomerQuotes() {
    const tbody = document.getElementById("customerQuotesTableBody");
    tbody.innerHTML = "";
    
    const rfqList = db.rfqs;
    if (rfqList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">No Requests for Quotation (RFQs) registered yet.</td></tr>`;
        return;
    }
    
    rfqList.forEach(rfq => {
        const tr = document.createElement("tr");
        let badgeClass = "badge-info";
        if (rfq.status === "Quoted") badgeClass = "badge-warning";
        else if (rfq.status === "Rejected") badgeClass = "badge-danger";
        else if (rfq.status !== "Pending Review") badgeClass = "badge-success";
        
        let specString = `CPU: ${rfq.specs.cpu}, RAM: ${rfq.specs.ram}, SSD: ${rfq.specs.ssd}, Chassis: ${rfq.specs.chassisColor}`;
        let feasibilityText = rfq.feasibility ? (rfq.feasibility.feasible ? "Feasible" : "Unfeasible") : "Awaiting Feasibility Check";
        let feasibilityClass = rfq.feasibility ? (rfq.feasibility.feasible ? "badge-success" : "badge-danger") : "badge-info";
        let costTotal = rfq.quote ? "$" + rfq.quote.totalCost.toLocaleString() : "-";
        let timeText = rfq.feasibility ? rfq.feasibility.deliveryTimeDays + " Days" : "-";
        
        let actionBtn = "";
        if (rfq.status === "Quoted") {
            actionBtn = `<button class="btn btn-xs btn-success" onclick="approveCustomerQuotation('${rfq.id}')">Approve & Order</button>
                         <button class="btn btn-xs btn-danger" onclick="rejectCustomerQuotation('${rfq.id}')">Decline</button>`;
        } else {
            actionBtn = `<span style="color: var(--text-muted); font-size:11px;">No Action Needed</span>`;
        }
        
        tr.innerHTML = `
            <td><strong>${rfq.id}</strong></td>
            <td><span class="spec-tag">${rfq.specs.cpu}</span><span class="spec-tag">${rfq.specs.ram}</span><span class="spec-tag">${rfq.specs.ssd}</span></td>
            <td>${rfq.qty} Units</td>
            <td><span class="badge ${feasibilityClass}">${feasibilityText}</span></td>
            <td><strong>${costTotal}</strong></td>
            <td>${timeText}</td>
            <td><span class="badge ${badgeClass}">${rfq.status}</span></td>
            <td style="display:flex; gap:6px;">${actionBtn}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderCustomerOrders() {
    const leftList = document.getElementById("customerOrdersLeftList");
    leftList.innerHTML = "";
    
    // Filter active orders
    const orders = db.rfqs.filter(r => !["Pending Review", "Quoted", "Rejected"].includes(r.status));
    
    if (orders.length === 0) {
        leftList.innerHTML = `<tr><td colspan="2" style="text-align: center; color: var(--text-muted);">No active orders placed yet.</td></tr>`;
        return;
    }
    
    orders.forEach(ord => {
        const tr = document.createElement("tr");
        tr.style.cursor = "pointer";
        tr.setAttribute("onclick", `trackCustomerOrder('${ord.id}')`);
        if (activeWorkflowRfqId === ord.id) {
            tr.style.backgroundColor = "rgba(59, 130, 246, 0.1)";
        }
        
        tr.innerHTML = `
            <td><strong>${ord.id}</strong></td>
            <td><span class="badge badge-info" style="font-size: 10px;">${ord.status}</span></td>
        `;
        leftList.appendChild(tr);
    });
    
    if (activeWorkflowRfqId) {
        renderOrderTimelineTracker(activeWorkflowRfqId);
    }
}

function trackCustomerOrder(id) {
    activeWorkflowRfqId = id;
    renderCustomerOrders();
}

function renderOrderTimelineTracker(rfqId) {
    const container = document.getElementById("customerActiveWorkflowTracker");
    container.innerHTML = "";
    
    const rfq = db.rfqs.find(r => r.id === rfqId);
    if (!rfq) return;
    
    // Workflow steps list
    const stages = [
        { status: "QUOTE_APPROVED", title: "Sales Order Initialised", desc: "Technical quotation agreed. Billing ledger initialized." },
        { status: "PROCURE_PO_ISSUED", title: "Procurement RFQs Dispatched", desc: "Identified purchased bill of materials. POs sent to partners." },
        { status: "SUPPLIER_SHIPPED", title: "Supplier Shipments Dispatched", desc: "Suppliers loaded silicon and panels. Deliveries in carrier pipeline." },
        { status: "INCOMING_QC_PASSED", title: "Incoming Quality Verified", desc: "Passed incoming QA. Component volumes booked in warehouse ledger." },
        { status: "MFG_PLANNED", title: "Production Work Orders Scheduled", desc: "Metal fabrication, Stamping planning, CNC routing approved." },
        { status: "MFG_QC_PASSED", title: "Internal Parts Manufactured", desc: "Heat sink and chassis milled. Metal housings certified by QA." },
        { status: "ASSEMBLED", title: "Assembly Operations Executing", desc: "Internal chassis + outer component parts married on flow line." },
        { status: "FINAL_QC_PASSED", title: "Rigorous System Testing", desc: "Bench testing, stress tests, battery diagnostics successfully certified." },
        { status: "INVOICED", title: "Financial Clearance", desc: "Sales ledger closed, invoices and corporate warranty cards issued." },
        { status: "SHIPPED", title: "DHL Express Delivery Dispatch", desc: "Freight packages generated. Inbound air waybill tracking assigned." },
        { status: "DELIVERED", title: "Delivery Finalised", desc: "Products signed by client facility manager. Transaction locked." }
    ];
    
    let activeIndex = -1;
    stages.forEach((st, idx) => {
        // Evaluate active index
        if (rfq.status === st.status) activeIndex = idx;
    });
    
    // If order status is beyond or completed, check cases
    if (rfq.status === "DELIVERED") activeIndex = stages.length - 1;
    else if (activeIndex === -1) {
        // Search if current status is midway
        if (["SUPPLIER_ACCEPTED"].includes(rfq.status)) activeIndex = 1;
        else if (["MFG_EXECUTION_DONE"].includes(rfq.status)) activeIndex = 4;
        else if (["READY_FOR_ASSEMBLY"].includes(rfq.status)) activeIndex = 5;
    }
    
    const timelineDiv = document.createElement("div");
    timelineDiv.className = "timeline-vertical";
    
    stages.forEach((stage, idx) => {
        const item = document.createElement("div");
        item.className = "timeline-v-item";
        if (idx === activeIndex) item.className += " active";
        else if (idx < activeIndex || rfq.status === "DELIVERED") item.className += " completed";
        
        item.innerHTML = `
            <div class="timeline-v-time">Stage ${idx + 1}</div>
            <div class="timeline-v-title">${stage.title}</div>
            <div class="timeline-v-desc">${stage.desc}</div>
        `;
        timelineDiv.appendChild(item);
    });
    
    const cardHeader = document.createElement("div");
    cardHeader.style.marginBottom = "14px";
    cardHeader.innerHTML = `
        <h4 style="font-size: 15px; font-weight: 600;">Status Timeline for Order: <strong>${rfq.id}</strong></h4>
        <p style="font-size: 12px; color: var(--text-secondary); margin-top:4px;">Product: Laptop (${rfq.specs.cpu}, ${rfq.specs.ram}, ${rfq.specs.ssd}) - Qty: ${rfq.qty}</p>
    `;
    
    container.appendChild(cardHeader);
    container.appendChild(timelineDiv);
}

function submitCustomerRfq(e) {
    e.preventDefault();
    
    const id = `RFQ-2026-0${db.rfqs.length + 1}`;
    const company = document.getElementById("rfqCompanyName").value;
    const qty = parseInt(document.getElementById("rfqQuantity").value);
    const cpu = document.getElementById("rfqCpu").value;
    const ram = document.getElementById("rfqRam").value;
    const ssd = document.getElementById("rfqSsd").value;
    const chassis = document.getElementById("rfqChassis").value;
    const docInput = document.getElementById("rfqSpecDoc");
    const docName = docInput.files.length > 0 ? docInput.files[0].name : "custom_blueprint.pdf";
    
    const rfq = {
        id,
        customerName: company,
        specs: { cpu, ram, ssd, display: "15.6\" IPS", keyboard: "Backlit US", battery: "60Wh", wifi: "Wi-Fi 6", chassisColor: chassis },
        qty,
        specDocName: docName,
        status: "Pending Review",
        created: new Date().toISOString()
    };
    
    db.rfqs.push(rfq);
    saveDb("rfqs");
    
    // Add to ActiveMQ Queue
    db.activeMQ["RFQ Queue"]++;
    saveDb("activeMQ");
    
    logAudit(company, "customer", "SUBMIT_RFQ", `Customer submitted specification request ${id} (Qty: ${qty}). Entered RFQ JMS Queue.`);
    sendJmsNotification("RFQ Queue", `New Customer RFQ received: ${id} from ${company}`);
    
    showToast("RFQ Submitted", `${id} pushed to Technical Estimators queue.`, "success");
    
    // Clear Form
    document.getElementById("customerRfqForm").reset();
    
    updateUI();
    switchTab('customer', 'cust-rfq-list');
}

function approveCustomerQuotation(rfqId) {
    const rfq = db.rfqs.find(r => r.id === rfqId);
    if (!rfq) return;
    
    rfq.status = "QUOTE_APPROVED";
    saveDb("rfqs");
    
    // System automatically generates Invoice ledger entry as unpaid
    const invId = `INV-2026-0${db.invoices.length + 1}`;
    const gstRate = 0.18;
    const baseVal = rfq.quote.totalCost;
    const gstVal = Math.round(baseVal * gstRate);
    
    db.invoices.push({
        id: invId,
        rfqId: rfq.id,
        customerName: rfq.customerName,
        amount: baseVal,
        gst: gstVal,
        total: baseVal + gstVal,
        status: "Unpaid"
    });
    saveDb("invoices");
    
    logAudit(rfq.customerName, "customer", "APPROVE_QUOTE", `B2B Customer approved quote for ${rfq.id}. Total: $${rfq.quote.totalCost}. Generated sales order and pending invoice ${invId}`);
    
    // JMS Trigger
    db.activeMQ["Purchase Order Queue"]++;
    db.activeMQ["Manufacturing Queue"]++;
    saveDb("activeMQ");
    
    sendJmsNotification("Notification Queue", `Quotation accepted for ${rfqId}. Order initialized!`);
    
    showToast("Quotation Accepted", `Sales Order initialized for ${rfq.id}. Ready for Procurement.`, "success");
    updateUI();
}

function rejectCustomerQuotation(rfqId) {
    const rfq = db.rfqs.find(r => r.id === rfqId);
    if (!rfq) return;
    
    rfq.status = "Rejected";
    saveDb("rfqs");
    
    logAudit(rfq.customerName, "customer", "REJECT_QUOTE", `Customer rejected quote calculation for ${rfqId}.`);
    showToast("Quote Rejected", `${rfqId} has been archived as rejected.`, "info");
    updateUI();
}

// ---------------- 3. TECHNICAL ESTIMATION RENDERERS ----------------
function renderEstimatorPending() {
    const tbody = document.getElementById("estimatorPendingTableBody");
    tbody.innerHTML = "";
    
    const pendings = db.rfqs.filter(r => r.status === "Pending Review");
    if (pendings.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No pending RFQs needing technical feasibility analysis.</td></tr>`;
        return;
    }
    
    pendings.forEach(rfq => {
        const tr = document.createElement("tr");
        let specText = `CPU: ${rfq.specs.cpu}, RAM: ${rfq.specs.ram}, SSD: ${rfq.specs.ssd}, Color: ${rfq.specs.chassisColor}`;
        
        tr.innerHTML = `
            <td><strong>${rfq.id}</strong></td>
            <td>${rfq.customerName}</td>
            <td><span class="spec-tag">${rfq.specs.cpu}</span><span class="spec-tag">${rfq.specs.ram}</span><span class="spec-tag">${rfq.specs.ssd}</span></td>
            <td>${rfq.qty} Units</td>
            <td><a href="#" onclick="return false;"><i data-lucide="file-text" style="font-size:14px; vertical-align:middle;"></i> ${rfq.specDocName}</a></td>
            <td><button class="btn btn-xs btn-primary" onclick="openEstimatorModal('${rfq.id}')">Perform Estimate</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderEstimatorCompleted() {
    const tbody = document.getElementById("estimatorCompletedTableBody");
    tbody.innerHTML = "";
    
    const completed = db.rfqs.filter(r => r.status !== "Pending Review");
    if (completed.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No quotes evaluated yet.</td></tr>`;
        return;
    }
    
    completed.forEach(rfq => {
        const tr = document.createElement("tr");
        
        let mfgC = rfq.feasibility ? rfq.feasibility.mfgCost * rfq.qty : 0;
        let procC = rfq.feasibility ? rfq.feasibility.procurementCost * rfq.qty : 0;
        let totalMatCost = mfgC + procC;
        let quotePrice = rfq.quote ? rfq.quote.totalCost : 0;
        let totalMargin = quotePrice - totalMatCost;
        let feasibleVal = rfq.feasibility ? (rfq.feasibility.feasible ? "YES" : "NO") : "-";
        
        tr.innerHTML = `
            <td><strong>${rfq.id}</strong></td>
            <td>${rfq.customerName}</td>
            <td>$${totalMatCost.toLocaleString()}</td>
            <td>$${quotePrice.toLocaleString()}</td>
            <td style="color: ${totalMargin >= 0 ? 'var(--color-emerald)' : 'var(--color-rose)'}">
                <strong>$${totalMargin.toLocaleString()}</strong>
            </td>
            <td><span class="badge ${feasibleVal === 'YES' ? 'badge-success' : 'badge-danger'}">${feasibleVal}</span></td>
            <td><span class="badge badge-info">${rfq.status}</span></td>
        `;
        tbody.appendChild(tr);
    });
}

function openEstimatorModal(rfqId) {
    const rfq = db.rfqs.find(r => r.id === rfqId);
    if (!rfq) return;
    
    document.getElementById("estModalRfqId").value = rfqId;
    document.getElementById("estModalRfqDetails").innerHTML = `
        <strong>Client:</strong> ${rfq.customerName}<br>
        <strong>Specifications:</strong> Processor: ${rfq.specs.cpu}, Memory: ${rfq.specs.ram}, Drive: ${rfq.specs.ssd}, Chassis: ${rfq.specs.chassisColor}<br>
        <strong>Quantity:</strong> ${rfq.qty} Laptops
    `;
    
    // Set auto pricing guesses based on specifications selected
    let baseProcCost = rfq.specs.cpu.includes("i9") ? 550 : (rfq.specs.cpu.includes("i7") ? 450 : 380);
    if (rfq.specs.ram.includes("32GB")) baseProcCost += 40;
    if (rfq.specs.ram.includes("64GB")) baseProcCost += 100;
    if (rfq.specs.ssd.includes("1TB")) baseProcCost += 30;
    if (rfq.specs.ssd.includes("2TB")) baseProcCost += 80;
    
    document.getElementById("estModalProcCost").value = baseProcCost;
    document.getElementById("estModalMfgCost").value = 125; // standard metal and heatsink
    document.getElementById("estModalUnitQuote").value = Math.round((baseProcCost + 125) * 1.25); // 25% margin
    
    calculateMarginText();
    
    // Add real time margins monitoring inside modal
    document.getElementById("estModalUnitQuote").addEventListener("input", calculateMarginText);
    document.getElementById("estModalMfgCost").addEventListener("input", calculateMarginText);
    document.getElementById("estModalProcCost").addEventListener("input", calculateMarginText);
    
    document.getElementById("estimatorQuoteModal").classList.add("show");
}

function calculateMarginText() {
    const mfgCost = parseFloat(document.getElementById("estModalMfgCost").value) || 0;
    const procCost = parseFloat(document.getElementById("estModalProcCost").value) || 0;
    const unitQuote = parseFloat(document.getElementById("estModalUnitQuote").value) || 0;
    
    const margin = unitQuote - (mfgCost + procCost);
    const marginPercent = unitQuote > 0 ? ((margin / unitQuote) * 100).toFixed(1) : 0;
    
    const textEl = document.getElementById("estModalMarginText");
    textEl.innerText = `Est. Unit Margin: $${margin.toFixed(2)} (${marginPercent}%)`;
    if (margin < 0) {
        textEl.style.color = "var(--color-rose)";
    } else {
        textEl.style.color = "var(--color-emerald)";
    }
}

function closeEstimatorModal() {
    document.getElementById("estimatorQuoteModal").classList.remove("show");
}

function toggleFeasibilityCostInputs(val) {
    const container = document.getElementById("estFeasibilityInputs");
    if (val === "no") {
        container.style.display = "none";
    } else {
        container.style.display = "block";
    }
}

function submitTechnicalFeasibility(e) {
    e.preventDefault();
    
    const rfqId = document.getElementById("estModalRfqId").value;
    const isFeasible = document.getElementById("estModalFeasible").value === "yes";
    
    const rfq = db.rfqs.find(r => r.id === rfqId);
    if (!rfq) return;
    
    if (isFeasible) {
        const mfgCost = parseInt(document.getElementById("estModalMfgCost").value);
        const procurementCost = parseInt(document.getElementById("estModalProcCost").value);
        const unitQuote = parseInt(document.getElementById("estModalUnitQuote").value);
        const slaDays = parseInt(document.getElementById("estModalTime").value);
        
        rfq.status = "Quoted";
        rfq.feasibility = {
            feasible: true,
            mfgCost,
            procurementCost,
            deliveryTimeDays: slaDays,
            notes: "Feasibility review passed successfully."
        };
        rfq.quote = {
            unitPrice: unitQuote,
            totalCost: unitQuote * rfq.qty,
            expiryDate: new Date(Date.now() + 30 * 24 * 3600000).toISOString().split('T')[0]
        };
        
        // Dequeue from ActiveMQ
        if (db.activeMQ["RFQ Queue"] > 0) db.activeMQ["RFQ Queue"]--;
        db.activeMQ["Notification Queue"]++;
        saveDb("activeMQ");
        
        logAudit("TECHNICAL_ESTIMATOR", "estimator", "CALCULATE_QUOTE", `Technical Estimator approved feasibility & calculated costs for ${rfqId}. Unit Quote: $${unitQuote}. Generated formal quotation.`);
        sendJmsNotification("Notification Queue", `Technical Quote generated for ${rfqId}. Awaiting B2B Customer acceptance.`);
        showToast("Feasibility Approved", `Quotation of $${(unitQuote*rfq.qty).toLocaleString()} sent to B2B Customer for ${rfqId}.`, "success");
    } else {
        rfq.status = "Rejected";
        rfq.feasibility = { feasible: false, notes: "Requested CPU specs unfeasible for assembly line machines." };
        
        if (db.activeMQ["RFQ Queue"] > 0) db.activeMQ["RFQ Queue"]--;
        saveDb("activeMQ");
        
        logAudit("TECHNICAL_ESTIMATOR", "estimator", "FEASIBILITY_REJECT", `Technical Estimator rejected feasibility for ${rfqId}. Specifications unfeasible.`);
        showToast("RFQ Rejected", `${rfqId} set as unfeasible.`, "danger");
    }
    
    saveDb("rfqs");
    closeEstimatorModal();
    updateUI();
    switchTab('estimator', 'est-completed');
}

// ---------------- 4. PROCUREMENT RENDERERS ----------------
function renderProcurementPlanners() {
    const tbody = document.getElementById("procurementBuyTableBody");
    tbody.innerHTML = "";
    
    // Find orders waiting in QUOTE_APPROVED status (needs component purchases)
    const approvedOrders = db.rfqs.filter(r => r.status === "QUOTE_APPROVED");
    if (approvedOrders.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No sales orders needing supplier component purchases.</td></tr>`;
        return;
    }
    
    approvedOrders.forEach(ord => {
        const tr = document.createElement("tr");
        
        // Purchased components list needed
        const compsNeeded = ["Intel CPU", "RAM", "SSD", "Display", "Keyboard", "Battery cells", "WiFi Card"];
        const compTags = compsNeeded.map(c => `<span class="spec-tag">${c}</span>`).join(" ");
        
        // Stock analysis
        let ssdStock = db.inventory["comp-ssd"];
        let batStock = db.inventory["comp-battery-cells"];
        let stockWarning = "";
        
        if (ssdStock < ord.qty || batStock < ord.qty * 6) { // assuming 6 cells per battery
            stockWarning = `<span class="badge badge-warning">Shortage Identified</span>`;
        } else {
            stockWarning = `<span class="badge badge-success">Inventory Sufficient</span>`;
        }
        
        tr.innerHTML = `
            <td><strong>${ord.id}</strong></td>
            <td><div style="max-width: 320px;">${compTags}</div></td>
            <td>${ord.qty} Sets</td>
            <td>${stockWarning} (SSD Stock: ${ssdStock}, Cells: ${batStock})</td>
            <td><button class="btn btn-xs btn-primary" onclick="openProcureBidsModal('${ord.id}')"><i data-lucide="git-pull-request"></i> Source & Compare Bids</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderProcurementPOs() {
    const tbody = document.getElementById("procurementPoTableBody");
    tbody.innerHTML = "";
    
    if (db.purchaseOrders.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">No Purchase Orders (POs) issued to suppliers yet.</td></tr>`;
        return;
    }
    
    db.purchaseOrders.forEach(po => {
        const tr = document.createElement("tr");
        const sup = db.suppliers.find(s => s.id === po.supplierId);
        const supplierName = sup ? sup.name : po.supplierId;
        const totalCost = po.qty * po.unitPrice;
        
        let statusBadge = "badge-info";
        if (po.status === "Accepted") statusBadge = "badge-purple";
        else if (po.status === "Manufacturing") statusBadge = "badge-warning";
        else if (po.status === "Shipped") statusBadge = "badge-teal";
        else if (po.status === "Delivered" || po.status === "QC Checked") statusBadge = "badge-success";
        
        let qcBadge = `<span class="badge badge-info">Waiting Shipment</span>`;
        if (po.status === "Shipped") {
            qcBadge = `<button class="btn btn-xs btn-success" onclick="switchRole('quality'); switchTab('quality', 'qa-inspections'); selectQcTarget('${po.id}', 'incoming')">Trigger QA Inspection</button>`;
        } else if (po.status === "QC Checked") {
            qcBadge = `<span class="badge badge-success">QA Certified</span>`;
        } else if (po.status === "Delivered") {
            qcBadge = `<span class="badge badge-warning">Awaiting QC</span>`;
        }
        
        tr.innerHTML = `
            <td><strong>${po.id}</strong></td>
            <td>${supplierName}</td>
            <td>${po.componentName}</td>
            <td>${po.qty} units</td>
            <td><strong>$${totalCost.toLocaleString()}</strong></td>
            <td><span class="badge ${statusBadge}">${po.status}</span></td>
            <td>${po.trackingNumber || '-'}</td>
            <td>${qcBadge}</td>
        `;
        tbody.appendChild(tr);
    });
}

function openProcureBidsModal(orderId) {
    const ord = db.rfqs.find(r => r.id === orderId);
    if (!ord) return;
    
    document.getElementById("procModalOrderId").value = orderId;
    document.getElementById("procModalDetails").innerText = `
        Components required for Laptop Order ${orderId}. Quantity: ${ord.qty} units of Silicon, Screen, Cells, and Peripherals.
    `;
    
    const container = document.getElementById("procSupplierBidsGrid");
    container.innerHTML = "";
    
    // Simulate bid gathering from 5 main suppliers
    const bids = [
        { supplier: "Intel Corp", item: "Core i7 CPU & WiFi-6", price: 235, time: 5, id: "intel" },
        { supplier: "Samsung Electronics", item: "16GB RAM & 512GB SSD", price: 110, time: 4, id: "samsung" },
        { supplier: "LG Display Co", item: "15.6\" IPS Panel Screen", price: 110, time: 7, id: "lg-display" },
        { supplier: "KeyTronic Corp", item: "US Backlit Keyboard", price: 25, time: 6, id: "keytronic" },
        { supplier: "Simplo Technology", item: "Battery Cells Pack", price: 35, time: 5, id: "simplo" }
    ];
    
    bids.forEach(b => {
        const div = document.createElement("div");
        div.className = "supplier-bid-card selected"; // Auto select all required components suppliers
        div.innerHTML = `
            <div>
                <div class="bid-supplier-name">${b.supplier}</div>
                <div style="font-size:11px; color:var(--text-secondary); margin-bottom:10px;">${b.item}</div>
                <div class="bid-stat">
                    <span style="color: var(--text-muted)">Unit Price:</span>
                    <span class="bid-val">$${b.price}</span>
                </div>
                <div class="bid-stat">
                    <span style="color: var(--text-muted)">Lead Time:</span>
                    <span class="bid-val">${b.time} Days</span>
                </div>
            </div>
            <div style="margin-top:12px; font-size:11px; color: var(--color-emerald); font-weight:600; display:flex; align-items:center; gap:4px;">
                <i data-lucide="check-circle" style="width:14px;"></i> Verified Primary Bidder
            </div>
        `;
        container.appendChild(div);
    });
    
    document.getElementById("procurementBidModal").classList.add("show");
    if (window.lucide) window.lucide.createIcons();
}

function closeProcureModal() {
    document.getElementById("procurementBidModal").classList.remove("show");
}

function issuePurchaseOrders() {
    const orderId = document.getElementById("procModalOrderId").value;
    const ord = db.rfqs.find(r => r.id === orderId);
    if (!ord) return;
    
    // Create POs for each supplier component required
    const poList = [
        { supplierId: "intel", compId: "comp-cpu", name: "Intel Core i7 CPU", price: 220, qty: ord.qty },
        { supplierId: "intel", compId: "comp-wifi", name: "Intel WiFi 6", price: 15, qty: ord.qty },
        { supplierId: "samsung", compId: "comp-ram", name: "16GB RAM", price: 45, qty: ord.qty },
        { supplierId: "samsung", compId: "comp-ssd", name: "512GB SSD", price: 65, qty: ord.qty },
        { supplierId: "lg-display", compId: "comp-display", name: "15.6\" IPS Panel", price: 110, qty: ord.qty },
        { supplierId: "keytronic", compId: "comp-keyboard", name: "Keyboard", price: 25, qty: ord.qty },
        { supplierId: "simplo", compId: "comp-battery-cells", name: "Battery cells", price: 35, qty: ord.qty * 6 } // assuming 6 cells per battery packs
    ];
    
    poList.forEach(po => {
        const poId = `PO-2026-0${db.purchaseOrders.length + 1}`;
        db.purchaseOrders.push({
            id: poId,
            rfqId: orderId,
            supplierId: po.supplierId,
            componentId: po.compId,
            componentName: po.name,
            qty: po.qty,
            unitPrice: po.price,
            status: "Sent",
            trackingNumber: "",
            invoiceUploaded: false
        });
    });
    
    saveDb("purchaseOrders");
    
    // Transition Order Status
    ord.status = "PROCURE_PO_ISSUED";
    saveDb("rfqs");
    
    // Decrement from Procurement Queue
    if (db.activeMQ["Purchase Order Queue"] > 0) db.activeMQ["Purchase Order Queue"]--;
    saveDb("activeMQ");
    
    logAudit("PROCUREMENT_MANAGER", "procurement", "ISSUE_PO", `Procurement Manager generated and dispatched ${poList.length} POs for order ${orderId}. Pushed to suppliers JMS consumer queue.`);
    sendJmsNotification("Purchase Order Queue", `Dispatched PO contracts to suppliers for order ${orderId}`);
    
    showToast("POs Issued Successfully", `Dispatched ${poList.length} POs to external suppliers.`, "success");
    closeProcureModal();
    updateUI();
    switchTab('procurement', 'proc-po-list');
}

// ---------------- 5. SUPPLIER PORTAL RENDERERS ----------------
function switchSupplierPortal(suppId) {
    currentSupplierPortalId = suppId;
    updateUI();
}

function renderSupplierPortal() {
    const inboxBody = document.getElementById("supplierPoInboxTableBody");
    inboxBody.innerHTML = "";
    
    const mfgBody = document.getElementById("supplierMfgTableBody");
    mfgBody.innerHTML = "";
    
    // Filter POs for selected supplier
    const pos = db.purchaseOrders.filter(po => po.supplierId === currentSupplierPortalId);
    
    if (pos.length === 0) {
        inboxBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No PO contracts assigned to this Supplier.</td></tr>`;
        mfgBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No items in manufacturing pipeline.</td></tr>`;
        return;
    }
    
    // Inbox tab POs
    const inboxPos = pos.filter(po => po.status === "Sent");
    if (inboxPos.length === 0) {
        inboxBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No pending PO contracts awaiting review.</td></tr>`;
    } else {
        inboxPos.forEach(po => {
            const tr = document.createElement("tr");
            const total = po.qty * po.unitPrice;
            
            tr.innerHTML = `
                <td><strong>${po.id}</strong></td>
                <td>${po.componentName}</td>
                <td>${po.qty} units</td>
                <td><strong>$${total.toLocaleString()}</strong></td>
                <td><span class="badge badge-info">${po.status}</span></td>
                <td style="display:flex; gap:6px;">
                    <button class="btn btn-xs btn-success" onclick="supplierAcceptPo('${po.id}')">Accept PO</button>
                    <button class="btn btn-xs btn-danger" onclick="supplierRejectPo('${po.id}')">Reject</button>
                </td>
            `;
            inboxBody.appendChild(tr);
        });
    }
    
    // Mfg and logistics tab POs
    const mfgPos = pos.filter(po => po.status !== "Sent");
    if (mfgPos.length === 0) {
        mfgBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No POs in manufacturing or logistics.</td></tr>`;
    } else {
        mfgPos.forEach(po => {
            const tr = document.createElement("tr");
            
            let mfgProgressVal = 0;
            if (po.status === "Manufacturing") mfgProgressVal = 40;
            else if (["Shipped", "Delivered", "QC Checked"].includes(po.status)) mfgProgressVal = 100;
            else if (po.status === "Accepted") mfgProgressVal = 0;
            
            let progressHtml = `
                <div style="width:120px;">
                    <div class="progress-container">
                        <div class="progress-bar ${mfgProgressVal === 100 ? 'success' : ''}" style="width: ${mfgProgressVal}%"></div>
                    </div>
                    <span style="font-size:10px; color:var(--text-secondary);">${mfgProgressVal}% Finished</span>
                </div>
            `;
            
            let actionBtn = "";
            if (po.status === "Accepted") {
                actionBtn = `<button class="btn btn-xs btn-primary" onclick="supplierStartManufacturing('${po.id}')">Start Tooling</button>`;
            } else if (po.status === "Manufacturing") {
                actionBtn = `<button class="btn btn-xs btn-success" onclick="supplierCompleteManufacturing('${po.id}')">Simulate Completion</button>`;
            } else {
                actionBtn = `<span class="badge badge-success"><i data-lucide="check" style="width:12px;"></i> Mfg Completed</span>`;
            }
            
            let shippingHtml = "";
            if (["Accepted", "Manufacturing"].includes(po.status)) {
                shippingHtml = `<span style="color:var(--text-muted); font-size:11px;">Waiting Completion</span>`;
            } else if (po.status === "Accepted" || po.status === "Manufacturing") {
                shippingHtml = `-`;
            } else if (po.status === "Shipped" || po.status === "Delivered" || po.status === "QC Checked") {
                shippingHtml = `<strong>${po.trackingNumber}</strong>`;
            }
            
            let dispatchBtn = "";
            if (po.status === "Accepted" || po.status === "Manufacturing") {
                dispatchBtn = `<button class="btn btn-xs btn-secondary" disabled>Dispatch</button>`;
            } else if (po.status === "Shipped" || po.status === "Delivered" || po.status === "QC Checked") {
                dispatchBtn = `<span class="badge badge-teal">Shipped</span>`;
            } else {
                // PO Accepted / Mfg complete but not shipped yet
                dispatchBtn = `<button class="btn btn-xs btn-teal" onclick="supplierDispatchPo('${po.id}')"><i data-lucide="send"></i> Dispatch DHL</button>`;
            }
            
            tr.innerHTML = `
                <td><strong>${po.id}</strong></td>
                <td>${po.componentName}</td>
                <td>${progressHtml}</td>
                <td>${actionBtn}</td>
                <td>${shippingHtml}</td>
                <td>${dispatchBtn}</td>
            `;
            mfgBody.appendChild(tr);
        });
    }
}

function supplierAcceptPo(poId) {
    const po = db.purchaseOrders.find(p => p.id === poId);
    if (!po) return;
    
    po.status = "Accepted";
    saveDb("purchaseOrders");
    
    logAudit(currentSupplierPortalId.toUpperCase(), "supplier", "ACCEPT_PO", `Supplier accepted PO contract ${poId} for ${po.qty} units of ${po.componentName}.`);
    showToast("PO Accepted", `Signed contract for ${poId}. Ready to start production.`, "success");
    updateUI();
}

function supplierRejectPo(poId) {
    const po = db.purchaseOrders.find(p => p.id === poId);
    if (!po) return;
    
    po.status = "Rejected";
    saveDb("purchaseOrders");
    
    logAudit(currentSupplierPortalId.toUpperCase(), "supplier", "REJECT_PO", `Supplier rejected PO contract ${poId}. Pushing notification back to procurement.`);
    showToast("PO Rejected", `Rejected contract for ${poId}.`, "danger");
    updateUI();
}

function supplierStartManufacturing(poId) {
    const po = db.purchaseOrders.find(p => p.id === poId);
    if (!po) return;
    
    po.status = "Manufacturing";
    saveDb("purchaseOrders");
    
    logAudit(currentSupplierPortalId.toUpperCase(), "supplier", "START_MFG", `Supplier started tooling production for ${po.componentName} under PO ${poId}.`);
    showToast("Production Started", `Tooling initiated for contract ${poId}.`, "info");
    updateUI();
}

function supplierCompleteManufacturing(poId) {
    const po = db.purchaseOrders.find(p => p.id === poId);
    if (!po) return;
    
    // Moves status to "Awaiting Dispatch"
    po.status = "Completed";
    saveDb("purchaseOrders");
    
    logAudit(currentSupplierPortalId.toUpperCase(), "supplier", "COMPLETE_MFG", `Supplier completed component fabrication for PO ${poId}. Awaiting carrier dispatch.`);
    showToast("Manufacturing Completed", `Part lot ready for carrier pick up.`, "success");
    updateUI();
}

function supplierDispatchPo(poId) {
    const po = db.purchaseOrders.find(p => p.id === poId);
    if (!po) return;
    
    const trackNum = `DHL-${currentSupplierPortalId.slice(0,3).toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;
    po.status = "Shipped";
    po.trackingNumber = trackNum;
    saveDb("purchaseOrders");
    
    // Add to Quality inspection Queue
    db.activeMQ["Quality Queue"]++;
    saveDb("activeMQ");
    
    logAudit(currentSupplierPortalId.toUpperCase(), "supplier", "DISPATCH_SHIPMENT", `Supplier dispatched components lot under air waybill ${trackNum}. Entered Quality JMS Queue.`);
    sendJmsNotification("Quality Queue", `Carrier dispatched component lot from ${currentSupplierPortalId} under tracking ${trackNum}`);
    
    showToast("Dispatched", `Carrier logistics notified. Tracking: ${trackNum}`, "success");
    updateUI();
    
    // Check if ALL purchase orders for a specific RFQ are shipped to advance order state
    checkAllSupplierPartsShippedForOrder(po.rfqId);
}

function checkAllSupplierPartsShippedForOrder(rfqId) {
    const posForOrder = db.purchaseOrders.filter(po => po.rfqId === rfqId);
    const allShipped = posForOrder.every(po => ["Shipped", "Delivered", "QC Checked"].includes(po.status));
    
    if (allShipped) {
        const rfq = db.rfqs.find(r => r.id === rfqId);
        if (rfq && rfq.status === "PROCURE_PO_ISSUED") {
            rfq.status = "SUPPLIER_SHIPPED";
            saveDb("rfqs");
            logAudit("SYSTEM", "system", "STATE_ADVANCE", `All supplier components for ${rfqId} dispatched by logistics partners. Status upgraded to SUPPLIER_SHIPPED.`);
            updateUI();
        }
    }
}

// ---------------- 6. MANUFACTURING SHOPFLOOR RENDERERS ----------------
function renderManufacturingPlanning() {
    const tbody = document.getElementById("mfgPlanningTableBody");
    tbody.innerHTML = "";
    
    // Identify sales orders waiting in quote approved or PO issued states (ready for routing design)
    const approvedOrders = db.rfqs.filter(r => ["QUOTE_APPROVED", "PROCURE_PO_ISSUED", "SUPPLIER_SHIPPED"].includes(r.status));
    
    // Filter manufacturing orders that are already planned
    const currentMfgIds = db.manufacturing.map(m => m.rfqId);
    const needingPlan = approvedOrders.filter(r => !currentMfgIds.includes(r.id));
    
    if (needingPlan.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No manufacturing orders requiring shopfloor routing and setup.</td></tr>`;
        return;
    }
    
    needingPlan.forEach(ord => {
        const tr = document.createElement("tr");
        
        tr.innerHTML = `
            <td><strong>${ord.id}</strong></td>
            <td><div style="font-size:12px;"><strong>Chassis:</strong> ${ord.specs.chassisColor} Anodized Metal<br><strong>Thermal:</strong> Copper Fins Heatsink<br><strong>Housing:</strong> Polycarbonate Battery Frame</div></td>
            <td><span class="spec-tag">CNC Milling</span><span class="spec-tag">Stamping Press</span><span class="spec-tag">Extrusion Molding</span></td>
            <td><span class="badge badge-warning">Unallocated</span></td>
            <td><button class="btn btn-xs btn-primary" onclick="allocateMfgPlan('${ord.id}')"><i data-lucide="plus-circle"></i> Design Route & Allocate Resources</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function allocateMfgPlan(rfqId) {
    const rfq = db.rfqs.find(r => r.id === rfqId);
    if (!rfq) return;
    
    const mfgId = `MO-2026-0${db.manufacturing.length + 1}`;
    
    // Auto-allocate resources (Machines, Operators)
    const machines = ["CNC Milling A", "Stamping Press B", "Plastic Extruder C"];
    const operators = ["John Doe (Lead)", "Sam Smith (CNC tech)"];
    
    db.manufacturing.push({
        id: mfgId,
        rfqId: rfqId,
        componentName: "Chassis, Heatsink & Housings",
        machines,
        operators,
        progress: 0,
        status: "Planning",
        created: new Date().toISOString()
    });
    
    saveDb("manufacturing");
    
    logAudit("MANUFACTURING_OPS", "manufacturing", "ALLOCATE_RESOURCES", `Manufacturing Ops designed route for ${mfgId} (Order Ref: ${rfqId}). CNC Milling, Stamping machine, workers John & Sam allocated.`);
    showToast("Resources Allocated", `Work orders initialized for Manufacturing Order ${mfgId}.`, "success");
    
    updateUI();
    switchTab('manufacturing', 'mfg-floor');
}

function renderManufacturingExecution() {
    const tbody = document.getElementById("mfgExecutionTableBody");
    tbody.innerHTML = "";
    
    if (db.manufacturing.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No manufacturing orders initialized.</td></tr>`;
        return;
    }
    
    db.manufacturing.forEach(m => {
        const tr = document.createElement("tr");
        
        let progressHtml = `
            <div style="width:120px;">
                <div class="progress-container">
                    <div class="progress-bar ${m.progress === 100 ? 'success' : ''}" style="width: ${m.progress}%"></div>
                </div>
                <span style="font-size:10px; color:var(--text-secondary);">${m.progress}% Completed</span>
            </div>
        `;
        
        let statusBadge = "badge-info";
        if (m.status === "Scheduled") statusBadge = "badge-purple";
        else if (m.status === "In Production") statusBadge = "badge-warning";
        else if (m.status === "Sample Product Created") statusBadge = "badge-teal";
        else if (m.status === "QC Checked" || m.status === "Completed") statusBadge = "badge-success";
        
        let actionBtn = "";
        if (m.status === "Planning") {
            actionBtn = `<button class="btn btn-xs btn-primary" onclick="startMfgRun('${m.id}')">Start Production</button>`;
        } else if (m.status === "In Production") {
            actionBtn = `<button class="btn btn-xs btn-success" onclick="advanceMfgProgress('${m.id}')">Run Feed (+25%)</button>`;
        } else if (m.status === "Sample Product Created") {
            actionBtn = `<span class="badge badge-teal">Sample under QA</span>`;
        } else if (m.status === "QC Checked") {
            actionBtn = `<button class="btn btn-xs btn-success" onclick="storeMfgPartsInInventory('${m.id}')">Store in Inventory</button>`;
        } else {
            actionBtn = `<span class="badge badge-success">Stored in Warehouse</span>`;
        }
        
        tr.innerHTML = `
            <td><strong>${m.id}</strong> <span style="font-size:10px; color:var(--text-muted)">(${m.rfqId})</span></td>
            <td>${m.componentName}</td>
            <td><div style="font-size:11px;">Mch: ${m.machines.join(", ")}<br>Wrk: ${m.operators.join(", ")}</div></td>
            <td>${progressHtml}</td>
            <td><span class="badge ${statusBadge}">${m.status}</span></td>
            <td>${actionBtn}</td>
        `;
        tbody.appendChild(tr);
    });
}

function startMfgRun(mfgId) {
    const m = db.manufacturing.find(item => item.id === mfgId);
    if (!m) return;
    
    // Deduct raw materials from warehouse
    db.inventory["raw-aluminum"] -= 100;
    db.inventory["raw-copper"] -= 50;
    db.inventory["raw-plastic"] -= 80;
    saveDb("inventory");
    
    m.status = "In Production";
    m.progress = 25;
    saveDb("manufacturing");
    
    // Trigger JMS
    db.activeMQ["Manufacturing Queue"]++;
    saveDb("activeMQ");
    
    logAudit("MANUFACTURING_OPS", "manufacturing", "START_RUN", `Start execution of ${mfgId}. Deducted 100 Alum, 50 Copper, 80 Plastic raw stocks from inventory ledger.`);
    sendJmsNotification("Manufacturing Queue", `Manufacturing line execution started for order ${mfgId}`);
    
    showToast("Production Running", `CNC and Stamping tools active. Raw materials deducted.`, "info");
    updateUI();
}

function advanceMfgProgress(mfgId) {
    const m = db.manufacturing.find(item => item.id === mfgId);
    if (!m) return;
    
    m.progress += 25;
    if (m.progress >= 100) {
        m.progress = 100;
        m.status = "Sample Product Created";
        
        // Dequeue from ActiveMQ
        if (db.activeMQ["Manufacturing Queue"] > 0) db.activeMQ["Manufacturing Queue"]--;
        db.activeMQ["Quality Queue"]++;
        saveDb("activeMQ");
        
        logAudit("MANUFACTURING_OPS", "manufacturing", "CREATE_SAMPLE", `Fabrication finished for ${mfgId}. Generated initial batch samples for quality inspection. Pushed to Quality Queue.`);
        sendJmsNotification("Quality Queue", `Completed fabrication lot for ${mfgId}. Awaiting sample inspection.`);
        
        showToast("Lot Complete", `Lot completed. Initial samples pushed to QA testing.`, "success");
    }
    
    saveDb("manufacturing");
    updateUI();
}

function storeMfgPartsInInventory(mfgId) {
    const m = db.manufacturing.find(item => item.id === mfgId);
    if (!m) return;
    
    const rfq = db.rfqs.find(r => r.id === m.rfqId);
    if (!rfq) return;
    
    m.status = "Completed";
    saveDb("manufacturing");
    
    // Add manufactured items to inventory stocks
    db.inventory["comp-chassis"] += rfq.qty;
    db.inventory["comp-heatsink"] += rfq.qty;
    db.inventory["comp-housing"] += rfq.qty;
    saveDb("inventory");
    
    logAudit("MANUFACTURING_OPS", "manufacturing", "WAREHOUSE_STORE", `Transferred manufactured parts (Qty: ${rfq.qty} of chassis, heatsinks, housing) from shopfloor to warehouse racks.`);
    showToast("Stored in Warehouse", `Stock updated for internal components.`, "success");
    updateUI();
    
    checkAllComponentsReadyForAssembly(m.rfqId);
}

function checkAllComponentsReadyForAssembly(rfqId) {
    const rfq = db.rfqs.find(r => r.id === rfqId);
    if (!rfq) return;
    
    // Requirements to assemble:
    // 3 manufactured parts in inventory >= rfq.qty
    // 7 purchased parts in inventory >= rfq.qty (cells need rfq.qty * 6)
    
    const mfgDone = db.manufacturing.find(m => m.rfqId === rfqId && m.status === "Completed");
    const supplierPartsDelivered = db.purchaseOrders.filter(po => po.rfqId === rfqId).every(po => po.status === "QC Checked");
    
    if (mfgDone && supplierPartsDelivered) {
        rfq.status = "READY_FOR_ASSEMBLY";
        saveDb("rfqs");
        
        db.activeMQ["Assembly Queue"]++;
        saveDb("activeMQ");
        
        logAudit("SYSTEM", "system", "STATE_ADVANCE", `All component dependencies resolved for order ${rfqId}. Placed on Assembly JMS Queue.`);
        sendJmsNotification("Assembly Queue", `Sales order ${rfqId} is ready for Assembly line operations.`);
        updateUI();
    }
}

// ---------------- 7. QUALITY ASSURANCE RENDERERS ----------------
let currentInspectTargetId = "";
let currentInspectTargetType = ""; // 'incoming' (PO) or 'internal' (MFG) or 'assembly' (RFQ)

function selectQcTarget(id, type) {
    currentInspectTargetId = id;
    currentInspectTargetType = type;
    openQualityInspectModal();
}

function renderQualityInspections() {
    const tbody = document.getElementById("qualityInspectionsTableBody");
    tbody.innerHTML = "";
    
    // Gather targets
    // 1. Incoming POs where status is 'Shipped' (logistics arrived at QA dock)
    const posToInspect = db.purchaseOrders.filter(po => po.status === "Shipped");
    // 2. Manufactured orders where status is 'Sample Product Created'
    const mfgsToInspect = db.manufacturing.filter(m => m.status === "Sample Product Created");
    // 3. Finished assembled products awaiting Final QA
    const rfqsToInspect = db.rfqs.filter(r => r.status === "ASSEMBLED");
    
    if (posToInspect.length === 0 && mfgsToInspect.length === 0 && rfqsToInspect.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No pending items on the quality assurance deck.</td></tr>`;
        return;
    }
    
    // Render POs
    posToInspect.forEach(po => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${po.id}</strong></td>
            <td>${po.componentName} (Incoming)</td>
            <td>Supplier: ${po.supplierId.toUpperCase()}</td>
            <td>${po.qty} units</td>
            <td><span class="badge badge-warning">Incoming QC</span></td>
            <td><button class="btn btn-xs btn-primary" onclick="selectQcTarget('${po.id}', 'incoming')">Run Test Suite</button></td>
        `;
        tbody.appendChild(tr);
    });
    
    // Render MFG Samples
    mfgsToInspect.forEach(m => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${m.id}</strong></td>
            <td>${m.componentName} (Sample)</td>
            <td>Internal Shopfloor</td>
            <td>Lot Sample (5 units)</td>
            <td><span class="badge badge-warning">Internal Sample QC</span></td>
            <td><button class="btn btn-xs btn-primary" onclick="selectQcTarget('${m.id}', 'internal')">Run Test Suite</button></td>
        `;
        tbody.appendChild(tr);
    });
    
    // Render Final Assembled laptops
    rfqsToInspect.forEach(rfq => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${rfq.id}</strong></td>
            <td>Finished Enterprise Laptop</td>
            <td>Assembly Line 1</td>
            <td>${rfq.qty} Units</td>
            <td><span class="badge badge-warning">Final Product Bench</span></td>
            <td><button class="btn btn-xs btn-primary" onclick="selectQcTarget('${rfq.id}', 'assembly')">Run Laptop Diagnostics</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function openQualityInspectModal() {
    const modal = document.getElementById("qualityInspectModal");
    const details = document.getElementById("qaModalInspectDetails");
    const testForm = document.getElementById("qaTestForms");
    
    document.getElementById("qaModalInspectId").value = currentInspectTargetId;
    document.getElementById("qaModalInspectType").value = currentInspectTargetType;
    
    if (currentInspectTargetType === "incoming") {
        const po = db.purchaseOrders.find(p => p.id === currentInspectTargetId);
        details.innerHTML = `
            <strong>Lot Ref:</strong> ${po.id}<br>
            <strong>Supplier:</strong> ${po.supplierId.toUpperCase()}<br>
            <strong>Component:</strong> ${po.componentName}<br>
            <strong>Quantity:</strong> ${po.qty} units
        `;
        
        document.getElementById("qaInspectModalHeader").innerText = "Incoming Materials Inspection Checklists:";
        testForm.innerHTML = `
            <div class="qc-test-suite">
                <div class="qc-test-item passed">
                    <div class="qc-test-name">Packaging Integrity</div>
                    <div class="qc-test-status" style="color:var(--color-emerald)">PASSED</div>
                </div>
                <div class="qc-test-item passed">
                    <div class="qc-test-name">Quantity Verification</div>
                    <div class="qc-test-status" style="color:var(--color-emerald)">PASSED</div>
                </div>
                <div class="qc-test-item">
                    <div class="qc-test-name">Silicon Diagnostics (Pin test)</div>
                    <div class="qc-test-status" style="color:var(--color-amber)">WAITING VERIFICATION</div>
                </div>
                <div class="qc-test-item">
                    <div class="qc-test-name">Dimensions Blueprint Check</div>
                    <div class="qc-test-status" style="color:var(--color-amber)">WAITING VERIFICATION</div>
                </div>
            </div>
        `;
    } else if (currentInspectTargetType === "internal") {
        const m = db.manufacturing.find(item => item.id === currentInspectTargetId);
        details.innerHTML = `
            <strong>Manufacturing Ref:</strong> ${m.id}<br>
            <strong>Routing Line:</strong> CNC Milling / Stamping<br>
            <strong>Parts:</strong> Metal Chassis, Heatsink & Housings
        `;
        
        document.getElementById("qaInspectModalHeader").innerText = "Manufactured Sample Metal Fabrication Checklists:";
        testForm.innerHTML = `
            <div class="qc-test-suite">
                <div class="qc-test-item passed">
                    <div class="qc-test-name">CNC Micro-Dimensions</div>
                    <div class="qc-test-status" style="color:var(--color-emerald)">PASSED</div>
                </div>
                <div class="qc-test-item">
                    <div class="qc-test-name">Anodizing Coating Density</div>
                    <div class="qc-test-status" style="color:var(--color-amber)">WAITING TESTING</div>
                </div>
                <div class="qc-test-item">
                    <div class="qc-test-name">Thermal Conductivity Fins</div>
                    <div class="qc-test-status" style="color:var(--color-amber)">WAITING TESTING</div>
                </div>
            </div>
        `;
    } else if (currentInspectTargetType === "assembly") {
        const rfq = db.rfqs.find(r => r.id === currentInspectTargetId);
        details.innerHTML = `
            <strong>Order Reference:</strong> ${rfq.id}<br>
            <strong>Finished Product:</strong> Custom Laptop (${rfq.specs.cpu}, ${rfq.specs.ram})<br>
            <strong>Batch Count:</strong> ${rfq.qty} Units
        `;
        
        document.getElementById("qaInspectModalHeader").innerText = "Rigorous Final System Diagnostics (Enterprise Bench):";
        testForm.innerHTML = `
            <div class="qc-test-suite" style="grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));">
                <div class="qc-test-item passed"><div class="qc-test-name">Functional Boot</div><div class="qc-test-status" style="color:var(--color-emerald)">PASSED</div></div>
                <div class="qc-test-item passed"><div class="qc-test-name">Display & Pixels</div><div class="qc-test-status" style="color:var(--color-emerald)">PASSED</div></div>
                <div class="qc-test-item"><div class="qc-test-name">Battery Charge</div><div class="qc-test-status" style="color:var(--color-amber)">TESTING</div></div>
                <div class="qc-test-item"><div class="qc-test-name">Keyboard Matrix</div><div class="qc-test-status" style="color:var(--color-amber)">TESTING</div></div>
                <div class="qc-test-item"><div class="qc-test-name">CPU Speed Step</div><div class="qc-test-status" style="color:var(--color-amber)">TESTING</div></div>
                <div class="qc-test-item"><div class="qc-test-name">Stress Test (GPU)</div><div class="qc-test-status" style="color:var(--color-amber)">TESTING</div></div>
                <div class="qc-test-item"><div class="qc-test-name">WiFi Performance</div><div class="qc-test-status" style="color:var(--color-amber)">TESTING</div></div>
            </div>
        `;
    }
    
    modal.classList.add("show");
}

function closeQualityInspectModal() {
    document.getElementById("qualityInspectModal").classList.remove("show");
}

function submitQaInspectionResult(isPassed) {
    const id = document.getElementById("qaModalInspectId").value;
    const type = document.getElementById("qaModalInspectType").value;
    
    if (type === "incoming") {
        const po = db.purchaseOrders.find(p => p.id === id);
        if (!po) return;
        
        if (isPassed) {
            po.status = "QC Checked";
            
            // Add component quantity to inventory stock!
            db.inventory[po.componentId] += po.qty;
            saveDb("inventory");
            
            if (db.activeMQ["Quality Queue"] > 0) db.activeMQ["Quality Queue"]--;
            saveDb("activeMQ");
            
            logAudit("QUALITY_ASSURANCE", "quality", "INCOMING_QC_PASS", `QA checked & verified supplier components under PO ${id}. Approved ${po.qty} units of ${po.componentName} for warehouse storage.`);
            showToast("QC Passed", `Stock updated. Added ${po.qty} units of ${po.componentName} to warehouse inventory.`, "success");
            
            checkAllComponentsReadyForAssembly(po.rfqId);
        } else {
            po.status = "Failed";
            logAudit("QUALITY_ASSURANCE", "quality", "INCOMING_QC_FAIL", `QA inspection FAILED for incoming components under PO ${id}. Rejected shipment lot.`);
            showToast("Lot Rejected", `Rejected incoming components for ${id}. Notified supplier.`, "danger");
        }
        saveDb("purchaseOrders");
    } else if (type === "internal") {
        const m = db.manufacturing.find(item => item.id === id);
        if (!m) return;
        
        if (isPassed) {
            m.status = "QC Checked";
            
            if (db.activeMQ["Quality Queue"] > 0) db.activeMQ["Quality Queue"]--;
            saveDb("activeMQ");
            
            logAudit("QUALITY_ASSURANCE", "quality", "MFG_QC_PASS", `QA checked and certified sample parts for Manufacturing Order ${id}. Allowed inventory warehouse transfer.`);
            showToast("Sample QC Approved", `Chassis and heatsink dimensions verified. Ready for warehouse.`, "success");
        } else {
            m.status = "In Production"; // send back to shopfloor
            m.progress = 50;
            logAudit("QUALITY_ASSURANCE", "quality", "MFG_QC_FAIL", `QA sample check FAILED for MO ${id}. Returned order back to shopfloor process routing.`);
            showToast("QC Failed", `Sample rejected. Returned to shopfloor for recalibration.`, "danger");
        }
        saveDb("manufacturing");
    } else if (type === "assembly") {
        const rfq = db.rfqs.find(r => r.id === id);
        if (!rfq) return;
        
        if (isPassed) {
            rfq.status = "FINAL_QC_PASSED";
            
            // Add finished goods to inventory
            db.inventory["prod-laptop"] += rfq.qty;
            saveDb("inventory");
            
            if (db.activeMQ["Quality Queue"] > 0) db.activeMQ["Quality Queue"]--;
            db.activeMQ["Finance Queue"]++;
            saveDb("activeMQ");
            
            logAudit("QUALITY_ASSURANCE", "quality", "FINAL_QC_PASS", `Final diagnostic benchmark tests PASSED for ${rfq.qty} units of finished laptops (Order: ${id}). Transferred finished stock to logistics depot. Generated Invoice Task.`);
            sendJmsNotification("Finance Queue", `Diagnostics certified for order ${id}. Request invoice generation.`);
            showToast("Final QC Passed", `Finished laptop batch certified and loaded in Finished Goods warehouse.`, "success");
        } else {
            rfq.status = "READY_FOR_ASSEMBLY"; // send back to assembly
            logAudit("QUALITY_ASSURANCE", "quality", "FINAL_QC_FAIL", `Diagnostics benchmark tests FAILED for finished laptops under order ${id}. Returned to assembly line for teardown.`);
            showToast("Teardown Required", `System test failed. Returned to Assembly.`, "danger");
        }
        saveDb("rfqs");
    }
    
    closeQualityInspectModal();
    updateUI();
}

function renderQualityAssembly() {
    const tbody = document.getElementById("qualityAssemblyTableBody");
    tbody.innerHTML = "";
    
    // Find orders in states: INCOMING_QC_PASSED, MFG_QC_PASSED, READY_FOR_ASSEMBLY (waiting assembly run)
    const assemblies = db.rfqs.filter(r => ["READY_FOR_ASSEMBLY", "ASSEMBLED"].includes(r.status));
    
    // Add items that are currently in progress
    const activeAssemblyIds = db.assembly.map(a => a.rfqId);
    const needingAssembly = assemblies.filter(r => !activeAssemblyIds.includes(r.id) && r.status === "READY_FOR_ASSEMBLY");
    
    // Render current active assemblies in database
    db.assembly.forEach(asm => {
        const tr = document.createElement("tr");
        const rfq = db.rfqs.find(r => r.id === asm.rfqId);
        if (!rfq) return;
        
        let progressHtml = `
            <div style="width:120px;">
                <div class="progress-container">
                    <div class="progress-bar ${asm.progress === 100 ? 'success' : ''}" style="width: ${asm.progress}%"></div>
                </div>
                <span style="font-size:10px; color:var(--text-secondary);">${asm.progress}% Assembled</span>
            </div>
        `;
        
        let actionBtn = "";
        if (asm.status === "Assembling") {
            actionBtn = `<button class="btn btn-xs btn-success" onclick="advanceAssemblyProgress('${asm.id}')">Execute Line (+33%)</button>`;
        } else {
            actionBtn = `<span class="badge badge-success">Assembly Complete</span>`;
        }
        
        tr.innerHTML = `
            <td><strong>${asm.id}</strong> <span style="font-size:10px; color:var(--text-muted)">(${asm.rfqId})</span></td>
            <td><span class="badge badge-success">3 Parts Staged</span></td>
            <td><span class="badge badge-success">7 Parts Staged</span></td>
            <td>${progressHtml}</td>
            <td>${actionBtn}</td>
        `;
        tbody.appendChild(tr);
    });
    
    // Render new assembly queues needing initialization
    needingAssembly.forEach(rfq => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${rfq.id}</strong></td>
            <td><span class="badge badge-success">Components Ready</span></td>
            <td><span class="badge badge-success">Components Ready</span></td>
            <td><div style="font-size:11px; color:var(--text-muted);">Waiting startup</div></td>
            <td><button class="btn btn-xs btn-primary" onclick="startAssemblyLine('${rfq.id}')">Run Assembly Line</button></td>
        `;
        tbody.appendChild(tr);
    });
    
    if (db.assembly.length === 0 && needingAssembly.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No laptop assembly lines running or queued.</td></tr>`;
    }
}

function startAssemblyLine(rfqId) {
    const rfq = db.rfqs.find(r => r.id === rfqId);
    if (!rfq) return;
    
    const asmId = `ASM-2026-0${db.assembly.length + 1}`;
    
    // Deduct manufactured parts and purchased parts from inventory!
    db.inventory["comp-chassis"] -= rfq.qty;
    db.inventory["comp-heatsink"] -= rfq.qty;
    db.inventory["comp-housing"] -= rfq.qty;
    
    db.inventory["comp-cpu"] -= rfq.qty;
    db.inventory["comp-ram"] -= rfq.qty;
    db.inventory["comp-ssd"] -= rfq.qty;
    db.inventory["comp-display"] -= rfq.qty;
    db.inventory["comp-keyboard"] -= rfq.qty;
    db.inventory["comp-battery-cells"] -= rfq.qty * 6;
    db.inventory["comp-wifi"] -= rfq.qty;
    
    saveDb("inventory");
    
    db.assembly.push({
        id: asmId,
        rfqId,
        progress: 10,
        status: "Assembling"
    });
    saveDb("assembly");
    
    // Trigger JMS
    db.activeMQ["Assembly Queue"]++;
    saveDb("activeMQ");
    
    logAudit("QUALITY_LOGISTICS", "quality", "START_ASSEMBLY", `Assembly line active for order ${rfqId}. Deducted 10 components from warehouse inventory ledger to married assembly.`);
    sendJmsNotification("Assembly Queue", `Marrying components on Assembly line for order ${rfqId}`);
    
    showToast("Assembly Running", `Component batches loaded to conveyors. Parts married.`, "info");
    updateUI();
}

function advanceAssemblyProgress(asmId) {
    const asm = db.assembly.find(a => a.id === asmId);
    if (!asm) return;
    
    asm.progress += 30;
    if (asm.progress >= 100) {
        asm.progress = 100;
        asm.status = "Completed";
        
        const rfq = db.rfqs.find(r => r.id === asm.rfqId);
        if (rfq) {
            rfq.status = "ASSEMBLED";
            saveDb("rfqs");
        }
        
        // Dequeue from ActiveMQ
        if (db.activeMQ["Assembly Queue"] > 0) db.activeMQ["Assembly Queue"]--;
        db.activeMQ["Quality Queue"]++;
        saveDb("activeMQ");
        
        logAudit("QUALITY_LOGISTICS", "quality", "COMPLETE_ASSEMBLY", `Assembly completed for ${asmId}. Pushed to final quality diagnostics deck.`);
        sendJmsNotification("Quality Queue", `Finished assembly for order ${asm.rfqId}. Awaiting diagnostics benchmark.`);
        showToast("Assembly Complete", `Laptops assembled. Pushed to final Quality Diagnostics bench.`, "success");
    }
    
    saveDb("assembly");
    updateUI();
}

function renderQualityInventory() {
    const tbody = document.getElementById("qualityInventoryTableBody");
    tbody.innerHTML = "";
    
    db.products.forEach(p => {
        const tr = document.createElement("tr");
        const stock = db.inventory[p.id] !== undefined ? db.inventory[p.id] : 0;
        
        // Calculate committed
        let committed = 0;
        if (p.type === "purchased" || p.type === "manufactured") {
            const activeOrders = db.rfqs.filter(r => ["QUOTE_APPROVED", "PROCURE_PO_ISSUED", "SUPPLIER_ACCEPTED", "SUPPLIER_SHIPPED", "INCOMING_QC_PASSED", "MFG_PLANNED", "MFG_QC_PASSED", "READY_FOR_ASSEMBLY"].includes(r.status));
            activeOrders.forEach(ord => {
                let multiplier = 1;
                if (p.id === "comp-battery-cells") multiplier = 6;
                committed += ord.qty * multiplier;
            });
        }
        
        let alertBadge = `<span class="badge badge-success">OK</span>`;
        if (stock < p.minStock) {
            alertBadge = `<span class="badge badge-danger">LOW STOCK REORDER</span>`;
        }
        
        tr.innerHTML = `
            <td><strong>${p.name}</strong></td>
            <td><span class="spec-tag" style="text-transform:uppercase;">${p.category}</span></td>
            <td><span class="badge ${p.type === 'purchased' ? 'badge-info' : (p.type === 'manufactured' ? 'badge-purple' : 'badge-success')}">${p.type}</span></td>
            <td><strong>${stock} units</strong></td>
            <td>${committed} units</td>
            <td>${alertBadge}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderQualityFinanceAndShipping() {
    const finTbody = document.getElementById("qualityFinanceTableBody");
    finTbody.innerHTML = "";
    
    const shipTbody = document.getElementById("qualityShippingTableBody");
    shipTbody.innerHTML = "";
    
    // Invoices list
    if (db.invoices.length === 0) {
        finTbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No invoices pending.</td></tr>`;
    } else {
        db.invoices.forEach(inv => {
            const tr = document.createElement("tr");
            
            let actionBtn = "";
            if (inv.status === "Unpaid") {
                actionBtn = `<button class="btn btn-xs btn-success" onclick="simulatePaymentClearance('${inv.id}')"><i data-lucide="check"></i> Clear Payment</button>`;
            } else {
                actionBtn = `<span class="badge badge-success">PAID</span>`;
            }
            
            tr.innerHTML = `
                <td><strong>${inv.id}</strong></td>
                <td>${inv.rfqId}</td>
                <td>${inv.customerName}</td>
                <td><strong>$${inv.total.toLocaleString()}</strong> <span style="font-size:10px; color:var(--text-muted);">($${inv.gst.toLocaleString()} GST)</span></td>
                <td><span class="badge ${inv.status === 'Paid' ? 'badge-success' : 'badge-warning'}">${inv.status}</span></td>
                <td>${actionBtn}</td>
            `;
            finTbody.appendChild(tr);
        });
    }
    
    // Shipments list
    // Gather orders in final QC passed state or invoiced or shipped
    const readyToShipRfqs = db.rfqs.filter(r => ["FINAL_QC_PASSED", "INVOICED", "SHIPPED", "DELIVERED"].includes(r.status));
    
    // Synced shipments list
    if (readyToShipRfqs.length === 0) {
        shipTbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No shipments queued.</td></tr>`;
    } else {
        readyToShipRfqs.forEach(rfq => {
            let ship = db.shipments.find(s => s.rfqId === rfq.id);
            if (!ship && ["FINAL_QC_PASSED", "INVOICED"].includes(rfq.status)) {
                // generate draft shipment
                const shpId = `SHP-2026-0${db.shipments.length + 1}`;
                ship = {
                    id: shpId,
                    rfqId: rfq.id,
                    address: "Client Corporate HQ Depot",
                    trackingNo: "",
                    status: "Packaging"
                };
                db.shipments.push(ship);
                saveDb("shipments");
            }
            if (!ship) return;
            
            const tr = document.createElement("tr");
            let actionBtn = "";
            
            if (ship.status === "Packaging") {
                actionBtn = `<button class="btn btn-xs btn-primary" onclick="dispatchLogisticsShipment('${ship.id}')">Ship & Issue Tracking</button>`;
            } else if (ship.status === "Shipped" || ship.status === "In Transit") {
                actionBtn = `<button class="btn btn-xs btn-success" onclick="simulateDeliveryToCustomer('${ship.id}')">Delivered (Verify Sign)</button>`;
            } else {
                actionBtn = `<span class="badge badge-success">Delivered</span>`;
            }
            
            tr.innerHTML = `
                <td><strong>${ship.id}</strong></td>
                <td>${ship.rfqId}</td>
                <td>${ship.address}</td>
                <td>${ship.trackingNo || '<span style="color:var(--text-muted);">Draft</span>'}</td>
                <td><span class="badge ${ship.status === 'Delivered' ? 'badge-success' : 'badge-warning'}">${ship.status}</span></td>
                <td>${actionBtn}</td>
            `;
            shipTbody.appendChild(tr);
        });
    }
}

function simulatePaymentClearance(invId) {
    const inv = db.invoices.find(i => i.id === invId);
    if (!inv) return;
    
    inv.status = "Paid";
    saveDb("invoices");
    
    const rfq = db.rfqs.find(r => r.id === inv.rfqId);
    if (rfq && rfq.status === "FINAL_QC_PASSED") {
        rfq.status = "INVOICED";
        saveDb("rfqs");
    }
    
    if (db.activeMQ["Finance Queue"] > 0) db.activeMQ["Finance Queue"]--;
    saveDb("activeMQ");
    
    logAudit("FINANCE", "quality", "CLEAR_PAYMENT", `Corporate Finance cleared payment transaction for invoice ${invId}. Order Ref: ${inv.rfqId}`);
    showToast("Invoice Settled", `Payment successfully cleared for invoice ${invId}.`, "success");
    updateUI();
}

function dispatchLogisticsShipment(shipId) {
    const ship = db.shipments.find(s => s.id === shipId);
    if (!ship) return;
    
    const rfq = db.rfqs.find(r => r.id === ship.rfqId);
    if (!rfq) return;
    
    const trackNum = `DHL-EXP-${Math.floor(100000000 + Math.random() * 900000000)}`;
    
    ship.status = "In Transit";
    ship.trackingNo = trackNum;
    saveDb("shipments");
    
    rfq.status = "SHIPPED";
    saveDb("rfqs");
    
    logAudit("LOGISTICS", "quality", "SHIP_ORDER", `Logistics packaged finished laptops and dispatched shipment ${shipId} under waybill ${trackNum} for order ${ship.rfqId}`);
    showToast("Shipment Dispatched", `DHL carrier dispatched. Waybill: ${trackNum}`, "success");
    updateUI();
}

function simulateDeliveryToCustomer(shipId) {
    const ship = db.shipments.find(s => s.id === shipId);
    if (!ship) return;
    
    const rfq = db.rfqs.find(r => r.id === ship.rfqId);
    if (!rfq) return;
    
    ship.status = "Delivered";
    saveDb("shipments");
    
    rfq.status = "DELIVERED";
    saveDb("rfqs");
    
    // finished laptop decrements from finished inventory stock as it left the warehouse
    db.inventory["prod-laptop"] -= rfq.qty;
    saveDb("inventory");
    
    logAudit("SYSTEM", "system", "ORDER_COMPLETE", `Delivery signed off by client facility manager. Transaction for order ${rfq.id} completed and archived. Decremented finished goods inventory stock by ${rfq.qty}.`);
    showToast("Order Delivered", `Order ${rfq.id} marked as fully delivered. Workflow complete.`, "success");
    updateUI();
}

// ---------------- 8. SYSADMIN AUDIT LOGS & VIEWS ----------------
function renderSystemLogs() {
    const tbody = document.getElementById("adminAuditTableBody");
    tbody.innerHTML = "";
    
    // Sort audit logs chronological newest first
    const logs = [...db.auditLogs].reverse().slice(0, 50); // limit to last 50
    
    logs.forEach(l => {
        const tr = document.createElement("tr");
        const dt = new Date(l.timestamp).toLocaleTimeString();
        
        let roleBadge = "badge-info";
        if (l.role === "customer") roleBadge = "badge-purple";
        else if (l.role === "estimator") roleBadge = "badge-warning";
        else if (l.role === "procurement") roleBadge = "badge-teal";
        else if (l.role === "supplier") roleBadge = "badge-amber";
        else if (l.role === "manufacturing") roleBadge = "badge-danger";
        else if (l.role === "quality" || l.role === "system") roleBadge = "badge-success";
        
        tr.innerHTML = `
            <td><span style="font-family:monospace; color:var(--text-secondary);">${dt}</span></td>
            <td><strong style="font-size:12px;">${l.user}</strong><br><span class="badge ${roleBadge}" style="font-size:9px; padding:1px 4px;">${l.role}</span></td>
            <td><span style="font-family:monospace; font-weight:600;">${l.action}</span></td>
            <td><div style="font-size:12px; max-width: 500px; color:var(--text-secondary);">${l.details}</div></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderAdminWorkflows() {
    const select = document.getElementById("adminWorkflowSelector");
    const currentVal = select.value;
    
    // Save selector options list
    select.innerHTML = `<option value="">Select active order...</option>`;
    
    const activeRfqs = db.rfqs.filter(r => r.status !== "Rejected");
    activeRfqs.forEach(rfq => {
        const option = document.createElement("option");
        option.value = rfq.id;
        option.innerText = `${rfq.id} - ${rfq.customerName} (Status: ${rfq.status})`;
        if (rfq.id === currentVal) option.selected = true;
        select.appendChild(option);
    });
    
    if (currentVal) {
        visualizeOrderWorkflow(currentVal);
    }
}

function visualizeOrderWorkflow(rfqId) {
    if (!rfqId) {
        document.getElementById("adminWorkflowContainer").innerHTML = `
            <div class="text-secondary" style="margin-top: 150px; text-align: center;">
                <i data-lucide="info" style="font-size: 48px; margin-bottom: 12px; color: var(--text-muted)"></i>
                <p>Select an active RFQ or Order above to view live technical workflow status</p>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
        return;
    }
    
    const rfq = db.rfqs.find(r => r.id === rfqId);
    if (!rfq) return;
    
    // Map State code to index in workflow
    const stages = [
        "SUBMITTED",            // 0: customer submits RFQ
        "FEASIBILITY_APPROVED", // 1: tech reviews feasibility
        "QUOTED",               // 2: cost estimate & quote generated
        "QUOTE_APPROVED",       // 3: customer approves quote
        "PROCURE_PO_ISSUED",    // 4: POs sent to suppliers & Mfg designs planning route
        "SUPPLIER_ACCEPTED",    // 5: Supplier accepted PO
        "SUPPLIER_SHIPPED",     // 6: Supplier shipped components & Shopfloor started mfg run
        "INCOMING_QC_PASSED",   // 7: QA certified supplier components & sample manufactured QC passed
        "READY_FOR_ASSEMBLY",   // 8: Staged all dependencies, assembly line running
        "ASSEMBLED",            // 9: Assembly complete, laptops sent to diagnostics
        "FINAL_QC_PASSED",      // 10: System diagnostics check complete, invoice generated
        "INVOICED",             // 11: Finance GST clear
        "SHIPPED",              // 12: Carrier dispatch
        "DELIVERED"             // 13: Delivery complete
    ];
    
    let stateIndex = stages.indexOf(rfq.status);
    if (stateIndex === -1) {
        // Fallbacks
        if (rfq.status === "Pending Review") stateIndex = 0;
        else if (rfq.status === "Completed") stateIndex = 13;
        else if (rfq.status === "MFG_PLANNED" || rfq.status === "MFG_EXECUTION_DONE") stateIndex = 6;
        else if (rfq.status === "MFG_QC_PASSED") stateIndex = 7;
        else if (rfq.status === "Rejected") stateIndex = -1;
    }
    
    // Function to calculate node class based on current state index
    function getClass(nodeIndex, branch) {
        // Evaluate for branch
        if (branch === "buy") {
            if (stateIndex >= 7) return "completed";
            if (stateIndex === 4 && nodeIndex === 4) return "active";
            if (stateIndex === 5 && (nodeIndex === 4 || nodeIndex === 5)) return "active";
            if (stateIndex === 6 && nodeIndex <= 7) return "active";
            if (stateIndex > 4 && nodeIndex < stateIndex) return "completed";
            return "pending";
        }
        if (branch === "mfg") {
            if (stateIndex >= 7) return "completed";
            if (stateIndex === 4 && nodeIndex === 4) return "active";
            if (stateIndex === 5 && nodeIndex === 4) return "active";
            if (stateIndex === 6 && nodeIndex <= 7) return "active";
            if (stateIndex > 4 && nodeIndex < stateIndex) return "completed";
            return "pending";
        }
        
        // Single central flow logic
        if (stateIndex === nodeIndex) return "active";
        if (stateIndex > nodeIndex) return "completed";
        return "pending";
    }
    
    // Build the SVG code dynamically
    const svgCode = `
    <svg width="100%" height="1500" viewBox="0 0 1000 1500" fill="none" xmlns="http://www.w3.org/2000/svg" style="border-radius:8px;">
        <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--text-muted)"/>
            </marker>
            <marker id="arrow-active" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--color-blue)"/>
            </marker>
            <marker id="arrow-completed" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--color-emerald)"/>
            </marker>
        </defs>
        
        <!-- ================= CENTRAL TOP PATH ================= -->
        <g class="wf-node ${getClass(0)}" id="wf-cust-rfq">
            <rect x="400" y="20" width="200" height="40" rx="6"/>
            <text x="500" y="44">Customer Submits RFQ</text>
        </g>
        
        <path d="M500,60 L500,90" stroke="${stateIndex >= 1 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 1 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(1)}" id="wf-tech-feasibility">
            <rect x="380" y="90" width="240" height="40" rx="6"/>
            <text x="500" y="114">Technical Reviews Feasibility</text>
        </g>
        
        <path d="M500,130 L500,160" stroke="${stateIndex >= 2 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 2 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(2)}" id="wf-cost-estimate">
            <rect x="380" y="160" width="240" height="40" rx="6"/>
            <text x="500" y="184">Cost Estimate & Quote Gen</text>
        </g>
        
        <path d="M500,200 L500,230" stroke="${stateIndex >= 3 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 3 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(3)}" id="wf-quote-approve">
            <polygon points="500,230 600,265 500,300 400,265"/>
            <text x="500" y="269" font-size="9">Client Approves?</text>
        </g>
        
        <!-- Decision Split paths -->
        <path d="M500,300 L500,340" stroke="${stateIndex >= 4 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 4 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(4)}" id="wf-route-split">
            <polygon points="500,340 580,380 500,420 420,380"/>
            <text x="500" y="384" font-size="9">In-house / Buy?</text>
        </g>
        
        <!-- Split Left (Procurement) -->
        <path d="M420,380 L250,380 L250,450" stroke="${stateIndex >= 4 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 4 ? 'arrow-completed' : 'arrow'})"/>
        
        <!-- Split Right (Mfg) -->
        <path d="M580,380 L750,380 L750,450" stroke="${stateIndex >= 4 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 4 ? 'arrow-completed' : 'arrow'})"/>
        
        <!-- ================= LEFT PROCUREMENT BRANCH ================= -->
        <g class="wf-node ${getClass(4, 'buy')}" id="wf-procure-rfq">
            <rect x="150" y="450" width="200" height="40" rx="6"/>
            <text x="250" y="474">Identify & Send supplier RFQs</text>
        </g>
        
        <path d="M250,490 L250,520" stroke="${stateIndex >= 5 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 5 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(5, 'buy')}" id="wf-procure-po">
            <rect x="160" y="520" width="180" height="40" rx="6"/>
            <text x="250" y="544">Issue Purchase Orders</text>
        </g>
        
        <path d="M250,560 L250,590" stroke="${stateIndex >= 6 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 6 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(6, 'buy')}" id="wf-supplier-mfg">
            <rect x="150" y="590" width="200" height="40" rx="6"/>
            <text x="250" y="614">Supplier Manufactures & Ships</text>
        </g>
        
        <path d="M250,630 L250,660" stroke="${stateIndex >= 7 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 7 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(7, 'buy')}" id="wf-incoming-qc">
            <polygon points="250,660 320,695 250,730 180,695"/>
            <text x="250" y="699" font-size="8">Incoming Quality?</text>
        </g>
        
        <path d="M250,730 L250,760" stroke="${stateIndex >= 7 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 7 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${stateIndex >= 7 ? 'completed' : 'pending'}" id="wf-proc-inventory">
            <rect x="170" y="760" width="160" height="40" rx="6"/>
            <text x="250" y="784">Warehouse Stocks Sourced</text>
        </g>
        
        <!-- ================= RIGHT MANUFACTURING BRANCH ================= -->
        <g class="wf-node ${getClass(4, 'mfg')}" id="wf-mfg-planning">
            <rect x="650" y="450" width="200" height="40" rx="6"/>
            <text x="750" y="474">Create Production Planning</text>
        </g>
        
        <path d="M750,490 L750,520" stroke="${stateIndex >= 5 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 5 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(5, 'mfg')}" id="wf-mfg-allocate">
            <rect x="650" y="520" width="200" height="40" rx="6"/>
            <text x="750" y="544">Allocate Operators & CNC</text>
        </g>
        
        <path d="M750,560 L750,590" stroke="${stateIndex >= 6 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 6 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(6, 'mfg')}" id="wf-mfg-execution">
            <rect x="640" y="590" width="220" height="40" rx="6"/>
            <text x="750" y="614">Milling Chassis / Heatsinks</text>
        </g>
        
        <path d="M750,630 L750,660" stroke="${stateIndex >= 7 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 7 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(7, 'mfg')}" id="wf-mfg-qc">
            <polygon points="750,660 820,695 750,730 680,695"/>
            <text x="750" y="699" font-size="8">Sample QC?</text>
        </g>
        
        <path d="M750,730 L750,760" stroke="${stateIndex >= 7 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 7 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${stateIndex >= 7 ? 'completed' : 'pending'}" id="wf-mfg-inventory">
            <rect x="670" y="760" width="160" height="40" rx="6"/>
            <text x="750" y="784">Warehouse Stocks Made</text>
        </g>
        
        <!-- ================= BOTTOM MERGING FLOW ================= -->
        <!-- Merging Left to Assembly -->
        <path d="M250,800 L250,840 L400,840" stroke="${stateIndex >= 8 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2"/>
        
        <!-- Merging Right to Assembly -->
        <path d="M750,800 L750,840 L600,840" stroke="${stateIndex >= 8 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2"/>
        
        <path d="M500,840 L500,860" stroke="${stateIndex >= 8 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 8 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(8)}" id="wf-assembly">
            <rect x="380" y="860" width="240" height="45" rx="6"/>
            <text x="500" y="887">Conveyor Assembly Line</text>
        </g>
        
        <path d="M500,905 L500,935" stroke="${stateIndex >= 9 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 9 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(9)}" id="wf-final-qc">
            <polygon points="500,935 580,975 500,1015 420,975"/>
            <text x="500" y="979" font-size="8">Final QA Diagnostics</text>
        </g>
        
        <path d="M500,1015 L500,1045" stroke="${stateIndex >= 11 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 11 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(11)}" id="wf-finance">
            <rect x="380" y="1045" width="240" height="45" rx="6"/>
            <text x="500" y="1072">Finance Invoicing & GST</text>
        </g>
        
        <path d="M500,1090 L500,1120" stroke="${stateIndex >= 12 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 12 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(12)}" id="wf-logistics">
            <rect x="380" y="1120" width="240" height="45" rx="6"/>
            <text x="500" y="1147">Logistics Packaging & Ship</text>
        </g>
        
        <path d="M500,1165 L500,1195" stroke="${stateIndex >= 13 ? 'var(--color-emerald)' : 'var(--text-muted)'}" stroke-width="2" marker-end="url(#${stateIndex >= 13 ? 'arrow-completed' : 'arrow'})"/>
        
        <g class="wf-node ${getClass(13)}" id="wf-customer-delivery">
            <rect x="380" y="1195" width="240" height="40" rx="6"/>
            <text x="500" y="1219">Customer Receives Laptop</text>
        </g>
        
        <!-- Legend or details -->
        <g transform="translate(100, 1300)" style="font-family: var(--font-body); font-size:12px;">
            <rect x="0" y="0" width="800" height="80" fill="var(--bg-input)" stroke="var(--border-medium)" rx="8"/>
            <circle cx="50" cy="40" r="10" fill="rgba(16, 185, 129, 0.15)" stroke="var(--color-emerald)" stroke-width="2"/>
            <text x="70" y="44" fill="var(--text-primary)" font-weight="600">Completed Node</text>
            
            <circle cx="300" cy="40" r="10" fill="rgba(59, 130, 246, 0.25)" stroke="var(--color-blue)" stroke-width="2.5"/>
            <text x="320" y="44" fill="var(--text-primary)" font-weight="600">Active Stage Node</text>
            
            <circle cx="570" cy="40" r="10" fill="#1a2333" stroke="var(--text-muted)" stroke-width="1.5"/>
            <text x="590" y="44" fill="var(--text-secondary)">Queued/Future Node</text>
        </g>
    </svg>
    `;
    
    document.getElementById("adminWorkflowContainer").innerHTML = svgCode;
}

function renderActiveMQRedisMonitors() {
    // Queues Render
    const qTbody = document.getElementById("activeMqQueuesTable");
    qTbody.innerHTML = "";
    
    Object.keys(db.activeMQ).forEach(qName => {
        const tr = document.createElement("tr");
        const count = db.activeMQ[qName];
        let status = `<span class="badge badge-success">Idle</span>`;
        if (count > 0) {
            status = `<span class="badge badge-warning" style="animation: pulse 1s infinite alternate;">Active</span>`;
        }
        
        tr.innerHTML = `
            <td><strong>${qName}</strong></td>
            <td><strong style="color: ${count > 0 ? 'var(--color-amber)' : 'inherit'}">${count} msgs</strong></td>
            <td>1 Consumer (Spring JMS)</td>
            <td>${status}</td>
        `;
        qTbody.appendChild(tr);
    });
    
    // Redis keys
    const rTbody = document.getElementById("redisKeysTable");
    rTbody.innerHTML = "";
    
    db.redis.keys.forEach((key, idx) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><code>${key}</code></td>
            <td>Hashmap</td>
            <td>${300 - (idx * 45)}s</td>
        `;
        rTbody.appendChild(tr);
    });
}

// ---------------- 9. JSON PERSISTENCE BROWSER ----------------
function loadJsonFile(fileName) {
    selectedJsonFile = fileName;
    
    // Highlight file name item
    document.querySelectorAll(".json-file-item").forEach(item => {
        item.classList.remove("active");
        if (item.innerText === fileName) {
            item.classList.add("active");
        }
    });
    
    const codeArea = document.getElementById("jsonContentArea");
    
    // Map fileName to local key
    const keyMap = {
        "users.json": "users",
        "products.json": "products",
        "rfqs.json": "rfqs",
        "purchaseOrders.json": "purchaseOrders",
        "suppliers.json": "suppliers",
        "inventory.json": "inventory",
        "manufacturing.json": "manufacturing",
        "assembly.json": "assembly",
        "quality.json": "quality",
        "invoices.json": "invoices",
        "shipments.json": "shipments",
        "notifications.json": "notifications"
    };
    
    const dbKey = keyMap[fileName];
    if (dbKey && db[dbKey]) {
        codeArea.innerText = JSON.stringify(db[dbKey], null, 4);
    } else {
        codeArea.innerText = `{ "error": "Table ${fileName} empty or locked." }`;
    }
}

// ================= JMS & CACHE SIMULATOR INTERNALS =================
function sendJmsNotification(queueName, text) {
    // Add Notification
    db.notifications.unshift({
        time: new Date().toISOString(),
        title: `JMS Queue: ${queueName}`,
        text,
        type: queueName.includes("Error") ? "danger" : "info"
    });
    saveDb("notifications");
    
    // Auto-update Redis caches on statistics shifts
    db.redis.hits += Math.floor(Math.random() * 5) + 1;
    saveDb("redis");
}

function simulateBackgroundInfrastructure() {
    // Shift ActiveMQ stats & Redis hits slightly to show life in sidebar/system monitors
    db.redis.hits += Math.floor(Math.random() * 8) + 2;
    db.redis.misses += Math.random() > 0.9 ? 1 : 0;
    saveDb("redis");
    
    // Redis hit rate calculation
    const total = db.redis.hits + db.redis.misses;
    const rate = total > 0 ? ((db.redis.hits / total) * 100).toFixed(1) : 100.0;
    
    document.getElementById("redisHitRate").innerText = `${rate}%`;
    
    // Calculate total ActiveMQ queue sizes
    const mqSum = Object.values(db.activeMQ).reduce((s, v) => s + v, 0);
    document.getElementById("activeMQLoad").innerText = `${mqSum} msgs`;
    
    updateActiveMQRedisMonitors();
}

// ================= TOAST NOTIFICATION UTILS =================
function showToast(title, message, type = "info") {
    const container = document.getElementById("toast-container");
    
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    
    let icon = "info";
    if (type === "success") icon = "check-circle";
    else if (type === "warning") icon = "alert-triangle";
    else if (type === "danger") icon = "x-circle";
    
    toast.innerHTML = `
        <div class="toast-icon"><i data-lucide="${icon}"></i></div>
        <div class="toast-body">
            <div class="toast-title">${title}</div>
            <div class="toast-text">${message}</div>
        </div>
    `;
    
    container.appendChild(toast);
    
    // Trigger Lucide icons inside toast
    if (window.lucide) window.lucide.createIcons();
    
    // Animation timing
    setTimeout(() => toast.classList.add("show"), 100);
    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 400);
    }, 4500);
}

function openNotificationsModal() {
    document.getElementById("notificationsModal").classList.add("show");
    renderNotificationsList();
}

function closeNotificationsModal() {
    document.getElementById("notificationsModal").classList.remove("show");
}

function renderNotificationsList() {
    const list = document.getElementById("notificationsList");
    list.innerHTML = "";
    
    if (db.notifications.length === 0) {
        list.innerHTML = `<p style="text-align:center; color:var(--text-secondary); margin:20px 0;">Notification queue empty.</p>`;
        return;
    }
    
    db.notifications.forEach(not => {
        const item = document.createElement("div");
        item.className = "timeline-v-item completed";
        
        let typeBadge = "badge-info";
        if (not.type === "success") typeBadge = "badge-success";
        else if (not.type === "danger") typeBadge = "badge-danger";
        
        const dt = new Date(not.time).toLocaleTimeString();
        
        item.innerHTML = `
            <div class="timeline-v-time">${dt} <span class="badge ${typeBadge}" style="font-size:8px; padding:1px 3px;">${not.title}</span></div>
            <div class="timeline-v-title" style="font-size:12px; font-weight:500;">${not.text}</div>
        `;
        list.appendChild(item);
    });
}

function clearAllNotifications() {
    db.notifications = [];
    saveDb("notifications");
    showToast("Notifications Cleared", "JMS audit logs reset.", "info");
    closeNotificationsModal();
    updateUI();
}

function logAudit(user, role, action, details) {
    db.auditLogs.push({
        timestamp: new Date().toISOString(),
        user,
        role,
        action,
        details
    });
    saveDb("auditLogs");
    
    // Sync JSON Database Explorer if open
    if (selectedJsonFile === "auditLogs.json" || selectedJsonFile === "notifications.json") {
        loadJsonFile(selectedJsonFile);
    }
}

// ================= CHARTING (INVENTORY VIZ) =================
function initCharts() {
    const ctx = document.getElementById("adminInventoryChart");
    if (!ctx) return;
    
    const inventoryData = db.products.map(p => {
        return {
            name: p.name.split(" ")[0] + " " + (p.name.split(" ")[1] || ""), // Shorten names
            stock: db.inventory[p.id] !== undefined ? db.inventory[p.id] : 0,
            min: p.minStock
        };
    });
    
    inventoryChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: inventoryData.map(d => d.name),
            datasets: [
                {
                    label: 'Current Warehouse Stock',
                    data: inventoryData.map(d => d.stock),
                    backgroundColor: inventoryData.map(d => d.stock < d.min ? 'rgba(239, 68, 68, 0.7)' : 'rgba(59, 130, 246, 0.7)'),
                    borderColor: inventoryData.map(d => d.stock < d.min ? 'rgba(239, 68, 68, 1)' : 'rgba(59, 130, 246, 1)'),
                    borderWidth: 1
                },
                {
                    label: 'Minimum Safety Stock Level',
                    data: inventoryData.map(d => d.min),
                    type: 'line',
                    borderColor: 'rgba(245, 158, 11, 0.8)',
                    borderWidth: 2,
                    fill: false,
                    pointStyle: 'circle'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: '#94a3b8', font: { family: 'Inter' } }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#94a3b8' }
                },
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#94a3b8' }
                }
            }
        }
    });
}

function updateCharts() {
    if (!inventoryChart) return;
    
    const inventoryData = db.products.map(p => {
        return {
            stock: db.inventory[p.id] !== undefined ? db.inventory[p.id] : 0,
            min: p.minStock
        };
    });
    
    inventoryChart.data.datasets[0].data = inventoryData.map(d => d.stock);
    inventoryChart.data.datasets[0].backgroundColor = inventoryData.map(d => d.stock < d.min ? 'rgba(239, 68, 68, 0.7)' : 'rgba(59, 130, 246, 0.7)');
    inventoryChart.data.datasets[0].borderColor = inventoryData.map(d => d.stock < d.min ? 'rgba(239, 68, 68, 1)' : 'rgba(59, 130, 246, 1)');
    inventoryChart.data.datasets[1].data = inventoryData.map(d => d.min);
    
    inventoryChart.update();
}

// ================= AUTOMATED WORKFLOW SIMULATION SYSTEM =================
function toggleAutoSimulation() {
    const btn = document.getElementById("btnRunSim");
    
    if (simTimer) {
        // Stop Simulation
        clearInterval(simTimer);
        simTimer = null;
        document.getElementById("simText").innerText = "Auto Demo Workflow";
        btn.classList.remove("sim-running");
        document.getElementById("simIcon").setAttribute("data-lucide", "play");
        if (window.lucide) window.lucide.createIcons();
        showToast("Simulation Paused", "Demo automated workflow paused.", "info");
    } else {
        // Start Simulation
        simStepIndex = 0;
        
        // Find or create an RFQ to process
        let activeRfq = db.rfqs.find(r => ["Pending Review", "Quoted", "QUOTE_APPROVED", "PROCURE_PO_ISSUED", "SUPPLIER_SHIPPED", "INCOMING_QC_PASSED", "READY_FOR_ASSEMBLY", "ASSEMBLED", "FINAL_QC_PASSED", "INVOICED", "SHIPPED"].includes(r.status));
        
        if (!activeRfq) {
            // Seed a new clean RFQ
            const id = `RFQ-2026-0${db.rfqs.length + 1}`;
            activeRfq = {
                id,
                customerName: "Dell-HP Joint Venture",
                specs: { cpu: "Intel Core i7", ram: "32GB", ssd: "1TB", display: "15.6\" IPS", keyboard: "Backlit US", battery: "60Wh", wifi: "Wi-Fi 6", chassisColor: "Space Black" },
                qty: 150,
                specDocName: "joint_venture_laptops.pdf",
                status: "Pending Review",
                created: new Date().toISOString()
            };
            db.rfqs.push(activeRfq);
            saveDb("rfqs");
            
            db.activeMQ["RFQ Queue"]++;
            saveDb("activeMQ");
            
            logAudit("SYSTEM", "system", "SEED_SIM_RFQ", `Automated Simulation seeded new RFQ ${id} to initiate workflow run.`);
            sendJmsNotification("RFQ Queue", `Simulation incoming RFQ received: ${id}`);
        }
        
        activeSimRfqId = activeRfq.id;
        
        // Switch view to admin and overview tab so they can watch the live diagram update!
        switchRole("admin");
        switchTab("admin", "sys-overview");
        document.getElementById("adminWorkflowSelector").value = activeSimRfqId;
        visualizeOrderWorkflow(activeSimRfqId);
        
        document.getElementById("simText").innerText = "Running Demo...";
        btn.classList.add("sim-running");
        document.getElementById("simIcon").setAttribute("data-lucide", "square");
        if (window.lucide) window.lucide.createIcons();
        
        showToast("Simulation Started", `Executing workflow steps for order ${activeSimRfqId} automatically.`, "success");
        
        // Run step immediately
        executeNextSimulationStep();
        
        // Interval timer every 6.5 seconds for visual steps
        simTimer = setInterval(executeNextSimulationStep, 6500);
    }
}

function executeNextSimulationStep() {
    const rfq = db.rfqs.find(r => r.id === activeSimRfqId);
    if (!rfq) {
        toggleAutoSimulation();
        return;
    }
    
    // State Router
    switch(rfq.status) {
        case "Pending Review":
            // 1. Estimate Feasibility
            showToast("Simulating Action", "Technical Estimator reviewing specs...", "info");
            setTimeout(() => {
                rfq.status = "Quoted";
                rfq.feasibility = { feasible: true, mfgCost: 125, procurementCost: 515, deliveryTimeDays: 14, notes: "Automated analysis complete." };
                rfq.quote = { unitPrice: 799, totalCost: 799 * rfq.qty, expiryDate: new Date(Date.now() + 30*24*3600000).toISOString().split('T')[0] };
                saveDb("rfqs");
                
                if (db.activeMQ["RFQ Queue"] > 0) db.activeMQ["RFQ Queue"]--;
                db.activeMQ["Notification Queue"]++;
                saveDb("activeMQ");
                
                logAudit("TECHNICAL_ESTIMATOR", "estimator", "CALCULATE_QUOTE", `Simulation: Approved feasibility & quoted $799/unit for ${rfq.id}.`);
                sendJmsNotification("Notification Queue", `Quote published for ${rfq.id}.`);
                showToast("RFQ Quoted", `FEASIBILITY APPROVED: formal quote sent to customer.`, "success");
                updateUI();
            }, 2000);
            break;
            
        case "Quoted":
            // 2. Customer Approves Quote
            showToast("Simulating Action", "B2B Customer reviewing quotation terms...", "info");
            setTimeout(() => {
                rfq.status = "QUOTE_APPROVED";
                saveDb("rfqs");
                
                const invId = `INV-2026-0${db.invoices.length + 1}`;
                const baseVal = rfq.quote.totalCost;
                const gstVal = Math.round(baseVal * 0.18);
                db.invoices.push({
                    id: invId,
                    rfqId: rfq.id,
                    customerName: rfq.customerName,
                    amount: baseVal,
                    gst: gstVal,
                    total: baseVal + gstVal,
                    status: "Unpaid"
                });
                saveDb("invoices");
                
                db.activeMQ["Purchase Order Queue"]++;
                db.activeMQ["Manufacturing Queue"]++;
                saveDb("activeMQ");
                
                logAudit(rfq.customerName, "customer", "APPROVE_QUOTE", `Simulation: Customer approved quotation for ${rfq.id}. Generated billing INV-2026-0${db.invoices.length}.`);
                sendJmsNotification("Notification Queue", `Sales Order agreed for ${rfq.id}. Processing supply logs.`);
                showToast("Quote Approved", `Order initialized. Procurement & Mfg channels active.`, "success");
                updateUI();
            }, 2000);
            break;
            
        case "QUOTE_APPROVED":
            // 3. Procurement issues Purchase Orders
            showToast("Simulating Action", "Procurement Manager selecting suppliers & issuing POs...", "info");
            setTimeout(() => {
                const poList = [
                    { supplierId: "intel", compId: "comp-cpu", name: "Intel Core i7 CPU", price: 220, qty: rfq.qty },
                    { supplierId: "intel", compId: "comp-wifi", name: "Intel WiFi 6", price: 15, qty: rfq.qty },
                    { supplierId: "samsung", compId: "comp-ram", name: "16GB RAM", price: 45, qty: rfq.qty },
                    { supplierId: "samsung", compId: "comp-ssd", name: "512GB SSD", price: 65, qty: rfq.qty },
                    { supplierId: "lg-display", compId: "comp-display", name: "15.6\" IPS Panel", price: 110, qty: rfq.qty },
                    { supplierId: "keytronic", compId: "comp-keyboard", name: "Keyboard", price: 25, qty: rfq.qty },
                    { supplierId: "simplo", compId: "comp-battery-cells", name: "Battery cells", price: 35, qty: rfq.qty * 6 }
                ];
                
                poList.forEach(po => {
                    const poId = `PO-2026-0${db.purchaseOrders.length + 1}`;
                    db.purchaseOrders.push({
                        id: poId,
                        rfqId: rfq.id,
                        supplierId: po.supplierId,
                        componentId: po.compId,
                        componentName: po.name,
                        qty: po.qty,
                        unitPrice: po.price,
                        status: "Sent",
                        trackingNumber: "",
                        invoiceUploaded: false
                    });
                });
                saveDb("purchaseOrders");
                
                rfq.status = "PROCURE_PO_ISSUED";
                saveDb("rfqs");
                
                if (db.activeMQ["Purchase Order Queue"] > 0) db.activeMQ["Purchase Order Queue"]--;
                saveDb("activeMQ");
                
                logAudit("PROCUREMENT_MANAGER", "procurement", "ISSUE_PO", `Simulation: Generated 7 Purchase Orders for order ${rfq.id}.`);
                sendJmsNotification("Purchase Order Queue", `Dispatched PO contracts to suppliers for order ${rfq.id}`);
                showToast("Purchase Orders Dispatched", `POs sent to supplier partner extranet hubs.`, "success");
                updateUI();
            }, 2000);
            break;
            
        case "PROCURE_PO_ISSUED":
            // 4. Supplier accepts POs and starts manufacturing components
            showToast("Simulating Action", "External Suppliers accepting POs and dispatching shipments...", "info");
            setTimeout(() => {
                // Auto Accept and Dispatch all POs for this RFQ
                const ordPos = db.purchaseOrders.filter(po => po.rfqId === rfq.id);
                ordPos.forEach(po => {
                    po.status = "Shipped";
                    po.trackingNumber = `DHL-${po.supplierId.slice(0,3).toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;
                });
                saveDb("purchaseOrders");
                
                rfq.status = "SUPPLIER_SHIPPED";
                saveDb("rfqs");
                
                db.activeMQ["Quality Queue"] += ordPos.length;
                saveDb("activeMQ");
                
                logAudit("SUPPLIER", "supplier", "DISPATCH_SHIPMENT", `Simulation: Partners shipped components under tracking. Entered Quality JMS Queue.`);
                sendJmsNotification("Quality Queue", `Suppliers shipped all component bills for order ${rfq.id}`);
                showToast("Logistics Dispatched", `Suppliers shipped parts. Inbound logistics active.`, "success");
                updateUI();
            }, 2000);
            break;
            
        case "SUPPLIER_SHIPPED":
            // 5. Incoming QA + Manufacture planning concurrently
            showToast("Simulating Action", "QA Operations inspecting supplier parts & shopfloor scheduling run...", "info");
            setTimeout(() => {
                // Approve all PO QC checks & increase inventory
                const ordPos = db.purchaseOrders.filter(po => po.rfqId === rfq.id);
                ordPos.forEach(po => {
                    po.status = "QC Checked";
                    db.inventory[po.componentId] += po.qty;
                });
                saveDb("purchaseOrders");
                saveDb("inventory");
                
                // Design internal manufacturing order
                const mfgId = `MO-2026-0${db.manufacturing.length + 1}`;
                db.manufacturing.push({
                    id: mfgId,
                    rfqId: rfq.id,
                    componentName: "Chassis, Heatsink & Housings",
                    machines: ["CNC Milling A", "Stamping Press B"],
                    operators: ["John Doe (Lead)", "Sam Smith"],
                    progress: 100, // bypass intermediate ticks
                    status: "Completed",
                    created: new Date().toISOString()
                });
                saveDb("manufacturing");
                
                // Add manufactured parts to inventory directly
                db.inventory["comp-chassis"] += rfq.qty;
                db.inventory["comp-heatsink"] += rfq.qty;
                db.inventory["comp-housing"] += rfq.qty;
                saveDb("inventory");
                
                rfq.status = "READY_FOR_ASSEMBLY";
                saveDb("rfqs");
                
                // Clear ActiveMQ queues
                db.activeMQ["Quality Queue"] = 0;
                db.activeMQ["Assembly Queue"]++;
                saveDb("activeMQ");
                
                logAudit("SYSTEM", "system", "INVENTORY_STAGED", `Simulation: All purchased and internally fabricated components staged in warehouse.`);
                sendJmsNotification("Assembly Queue", `Staged dependencies ready for conveyor assembly: ${rfq.id}`);
                showToast("Dependencies Staged", `All components QA cleared. Assembly line loaded.`, "success");
                updateUI();
                updateCharts();
            }, 2500);
            break;
            
        case "READY_FOR_ASSEMBLY":
            // 6. Running Assembly
            showToast("Simulating Action", "Marrying parts on assembly conveyor...", "info");
            setTimeout(() => {
                const asmId = `ASM-2026-0${db.assembly.length + 1}`;
                db.assembly.push({
                    id: asmId,
                    rfqId: rfq.id,
                    progress: 100,
                    status: "Completed"
                });
                saveDb("assembly");
                
                // Deduct component stocks
                db.inventory["comp-chassis"] -= rfq.qty;
                db.inventory["comp-heatsink"] -= rfq.qty;
                db.inventory["comp-housing"] -= rfq.qty;
                db.inventory["comp-cpu"] -= rfq.qty;
                db.inventory["comp-ram"] -= rfq.qty;
                db.inventory["comp-ssd"] -= rfq.qty;
                db.inventory["comp-display"] -= rfq.qty;
                db.inventory["comp-keyboard"] -= rfq.qty;
                db.inventory["comp-battery-cells"] -= rfq.qty * 6;
                db.inventory["comp-wifi"] -= rfq.qty;
                saveDb("inventory");
                
                rfq.status = "ASSEMBLED";
                saveDb("rfqs");
                
                if (db.activeMQ["Assembly Queue"] > 0) db.activeMQ["Assembly Queue"]--;
                db.activeMQ["Quality Queue"]++;
                saveDb("activeMQ");
                
                logAudit("QUALITY_LOGISTICS", "quality", "COMPLETE_ASSEMBLY", `Simulation: Assembled ${rfq.qty} finished laptops for order ${rfq.id}.`);
                sendJmsNotification("Quality Queue", `Finished assembly run. Awaiting final diagnostics.`);
                showToast("Assembly Complete", `Laptops compiled. Pushed to diagnostics bench.`, "success");
                updateUI();
                updateCharts();
            }, 2000);
            break;
            
        case "ASSEMBLED":
            // 7. Final Diagnostics QC Check
            showToast("Simulating Action", "Performing system hardware diagnostic tests...", "info");
            setTimeout(() => {
                rfq.status = "FINAL_QC_PASSED";
                db.inventory["prod-laptop"] += rfq.qty; // Added to Finished Goods Inventory
                saveDb("inventory");
                saveDb("rfqs");
                
                if (db.activeMQ["Quality Queue"] > 0) db.activeMQ["Quality Queue"]--;
                db.activeMQ["Finance Queue"]++;
                saveDb("activeMQ");
                
                logAudit("QUALITY_ASSURANCE", "quality", "FINAL_QC_PASS", `Simulation: Diagnostic tests PASSED. Loaded finished stock.`);
                sendJmsNotification("Finance Queue", `Diagnostics certified for order ${rfq.id}. Requesting billing.`);
                showToast("Diagnostics Passed", `Diagnostics certified. Laptops locked in Finished Goods bay.`, "success");
                updateUI();
                updateCharts();
            }, 2000);
            break;
            
        case "FINAL_QC_PASSED":
            // 8. Finance Clearance
            showToast("Simulating Action", "Generating invoice & warranty ledgers...", "info");
            setTimeout(() => {
                const inv = db.invoices.find(i => i.rfqId === rfq.id);
                if (inv) {
                    inv.status = "Paid";
                    saveDb("invoices");
                }
                
                rfq.status = "INVOICED";
                saveDb("rfqs");
                
                if (db.activeMQ["Finance Queue"] > 0) db.activeMQ["Finance Queue"]--;
                saveDb("activeMQ");
                
                logAudit("FINANCE", "quality", "CLEAR_PAYMENT", `Simulation: Finance cleared payment transaction.`);
                showToast("Payment Cleared", `GST Invoice & Warranties printed. Ready for dispatch.`, "success");
                updateUI();
            }, 2000);
            break;
            
        case "INVOICED":
            // 9. Shipping & DHL Courier Allocation
            showToast("Simulating Action", "Packaging finished laptops & booking courier cargo...", "info");
            setTimeout(() => {
                const shpId = `SHP-2026-0${db.shipments.length + 1}`;
                const trackNum = `DHL-EXP-${Math.floor(100000000 + Math.random() * 900000000)}`;
                
                db.shipments.push({
                    id: shpId,
                    rfqId: rfq.id,
                    address: "Client Corporate HQ Depot",
                    trackingNo: trackNum,
                    status: "In Transit"
                });
                saveDb("shipments");
                
                rfq.status = "SHIPPED";
                saveDb("rfqs");
                
                logAudit("LOGISTICS", "quality", "SHIP_ORDER", `Simulation: Shipment dispatched under waybill ${trackNum}.`);
                showToast("Freight Dispatched", `Shipment in transit via DHL Express.`, "success");
                updateUI();
            }, 2000);
            break;
            
        case "SHIPPED":
            // 10. Delivery Signature
            showToast("Simulating Action", "Courier truck arriving at destination...", "info");
            setTimeout(() => {
                const ship = db.shipments.find(s => s.rfqId === rfq.id);
                if (ship) {
                    ship.status = "Delivered";
                    saveDb("shipments");
                }
                
                rfq.status = "DELIVERED";
                saveDb("rfqs");
                
                // Decrement finished goods inventory
                db.inventory["prod-laptop"] -= rfq.qty;
                saveDb("inventory");
                
                logAudit("SYSTEM", "system", "ORDER_COMPLETE", `Simulation: Signatures verified. Order transaction finalized.`);
                showToast("Order Delivered", `All workflow steps complete. Dell JV received Laptops.`, "success");
                
                // Stop simulation
                toggleAutoSimulation();
            }, 2000);
            break;
            
        default:
            toggleAutoSimulation();
            break;
    }
}

// ================= INTERACTIVE PROCUREMENT WIZARD (10 STEPS) =================
let procWizardState = {
    activeOrderId: "DEMO-500",
    qty: 500,
    currentStep: 1,
    selectedComponent: "SSD",
    rfqSent: false,
    selectedSupplier: "",
    poGenerated: false,
    deliveryState: "Ordered",
    goodsReceived: false,
    qualityChecked: false,
    supplierMetrics: {
        intel: { name: "Intel Corp", onTime: 98, avgDelay: 0.5, rejectRate: 0.8, rating: 4.8, prevPrice: 4500 },
        samsung: { name: "Samsung Electronics", onTime: 95, avgDelay: 1.5, rejectRate: 1.2, rating: 4.5, prevPrice: 4300 },
        kingston: { name: "Kingston Technology", onTime: 91, avgDelay: 2.0, rejectRate: 2.5, rating: 4.1, prevPrice: 4100 },
        lgDisplay: { name: "LG Display Co", onTime: 96, avgDelay: 1.2, rejectRate: 1.0, rating: 4.6, prevPrice: 4700 }
    }
};

function loadProcurementWizardOrder(orderId) {
    procWizardState.activeOrderId = orderId;
    if (orderId === "DEMO-500") {
        procWizardState.qty = 500;
    } else {
        const rfq = db.rfqs.find(r => r.id === orderId);
        procWizardState.qty = rfq ? rfq.qty : 100;
    }
    
    // Reset state values for a fresh workspace run
    procWizardState.currentStep = 1;
    procWizardState.rfqSent = false;
    procWizardState.selectedSupplier = "";
    procWizardState.poGenerated = false;
    procWizardState.deliveryState = "Ordered";
    procWizardState.goodsReceived = false;
    procWizardState.qualityChecked = false;
    
    populateProcWizardOrderSelector();
    gotoProcStep(1);
}

function populateProcWizardOrderSelector() {
    const selector = document.getElementById("procWizardOrderSelector");
    if (!selector) return;
    
    selector.innerHTML = `<option value="DEMO-500" ${procWizardState.activeOrderId === 'DEMO-500' ? 'selected' : ''}>Demo Scenario: Customer (500 Laptops)</option>`;
    
    // Add all sales orders waiting for component procurement
    const eligibleRfqs = db.rfqs.filter(r => ["QUOTE_APPROVED", "PROCURE_PO_ISSUED", "SUPPLIER_SHIPPED"].includes(r.status));
    eligibleRfqs.forEach(rfq => {
        const option = document.createElement("option");
        option.value = rfq.id;
        option.innerText = `Sales Order: ${rfq.id} - ${rfq.customerName} (${rfq.qty} Laptops)`;
        if (rfq.id === procWizardState.activeOrderId) option.selected = true;
        selector.appendChild(option);
    });
}

function gotoProcStep(stepNum) {
    procWizardState.currentStep = stepNum;
    
    // Update active classes on step list items
    const listItems = document.querySelectorAll("#procStepList .proc-step-item");
    listItems.forEach((li, idx) => {
        const itemStep = idx + 1;
        li.classList.remove("active");
        li.classList.remove("completed");
        
        if (itemStep === stepNum) {
            li.classList.add("active");
        } else if (itemStep < stepNum) {
            li.classList.add("completed");
        }
    });
    
    renderProcStepWorksheet();
}

function renderProcStepWorksheet() {
    const worksheet = document.getElementById("procStepWorksheet");
    if (!worksheet) return;
    
    const qty = procWizardState.qty;
    const orderId = procWizardState.activeOrderId;
    const ssdStock = db.inventory["comp-ssd"] || 0;
    
    let html = "";
    
    switch(procWizardState.currentStep) {
        case 1: // Analyze Required Components
            html = `
                <div class="panel-header">
                    <div class="panel-title"><i data-lucide="layers"></i> Step 1: Analyze Required Components</div>
                    <span class="badge badge-info">BOM Breakdown</span>
                </div>
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:16px;">
                    Technical breakdown of the components required to build <strong>${qty} Finished Laptops</strong> for order Ref <strong>${orderId}</strong>.
                </p>
                <div class="table-responsive" style="margin-bottom:20px;">
                    <table class="table-custom">
                        <thead>
                            <tr>
                                <th>Required Component</th>
                                <th>Sourcing Channel</th>
                                <th>Multiplier Factor</th>
                                <th>Total Units Needed</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><strong>Intel Core i7 CPU</strong></td>
                                <td><span class="badge badge-info">Purchased</span></td>
                                <td>1x</td>
                                <td><strong>${qty} units</strong></td>
                            </tr>
                            <tr>
                                <td><strong>16GB LPDDR5 RAM</strong></td>
                                <td><span class="badge badge-info">Purchased</span></td>
                                <td>1x</td>
                                <td><strong>${qty} units</strong></td>
                            </tr>
                            <tr>
                                <td><strong>512GB NVMe SSD</strong></td>
                                <td><span class="badge badge-info">Purchased</span></td>
                                <td>1x</td>
                                <td><strong>${qty} units</strong></td>
                            </tr>
                            <tr>
                                <td><strong>15.6" IPS LCD Screen</strong></td>
                                <td><span class="badge badge-info">Purchased</span></td>
                                <td>1x</td>
                                <td><strong>${qty} units</strong></td>
                            </tr>
                            <tr>
                                <td><strong>US Backlit Keyboard</strong></td>
                                <td><span class="badge badge-info">Purchased</span></td>
                                <td>1x</td>
                                <td><strong>${qty} units</strong></td>
                            </tr>
                            <tr>
                                <td><strong>Intel Wi-Fi 6 AX201</strong></td>
                                <td><span class="badge badge-info">Purchased</span></td>
                                <td>1x</td>
                                <td><strong>${qty} units</strong></td>
                            </tr>
                            <tr>
                                <td><strong>Battery Cells (60Wh pack)</strong></td>
                                <td><span class="badge badge-info">Purchased</span></td>
                                <td>6x</td>
                                <td><strong>${qty * 6} cells</strong></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div style="display:flex; justify-content:flex-end;">
                    <button class="btn btn-primary" onclick="gotoProcStep(2)">Proceed to Inventory Check <i data-lucide="arrow-right"></i></button>
                </div>
            `;
            break;
            
        case 2: // Check Inventory
            const cpuStock = db.inventory["comp-cpu"] || 0;
            const ramStock = db.inventory["comp-ram"] || 0;
            const displayStock = db.inventory["comp-display"] || 0;
            const kbStock = db.inventory["comp-keyboard"] || 0;
            const wifiStock = db.inventory["comp-wifi"] || 0;
            const cellsStock = db.inventory["comp-battery-cells"] || 0;
            
            const cpuBuy = Math.max(0, qty - cpuStock);
            const ramBuy = Math.max(0, qty - ramStock);
            const ssdBuy = Math.max(0, qty - ssdStock);
            const displayBuy = Math.max(0, qty - displayStock);
            const kbBuy = Math.max(0, qty - kbStock);
            const wifiBuy = Math.max(0, qty - wifiStock);
            const cellsBuy = Math.max(0, (qty * 6) - cellsStock);
            
            html = `
                <div class="panel-header">
                    <div class="panel-title"><i data-lucide="database"></i> Step 2: Check Warehouse Stock & Shortage Analysis</div>
                    <span class="badge badge-warning">Shortage Ledger</span>
                </div>
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:16px;">
                    Cross-referencing bill of materials against current warehouse physical stock levels. Net deficit calculations dictate reorder quantities.
                </p>
                <div class="table-responsive" style="margin-bottom:20px;">
                    <table class="table-custom">
                        <thead>
                            <tr>
                                <th>Component</th>
                                <th>Gross Required</th>
                                <th>Available In stock</th>
                                <th>Net Buy Requirement</th>
                                <th>Status Alert</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>Intel Core i7 CPU</td>
                                <td>${qty}</td>
                                <td>${cpuStock}</td>
                                <td><strong style="color: ${cpuBuy > 0 ? 'var(--color-rose)' : 'inherit'}">${cpuBuy}</strong></td>
                                <td>${cpuBuy > 0 ? '<span class="badge badge-danger">Shortage</span>' : '<span class="badge badge-success">In Stock</span>'}</td>
                            </tr>
                            <tr>
                                <td>16GB LPDDR5 RAM</td>
                                <td>${qty}</td>
                                <td>${ramStock}</td>
                                <td><strong style="color: ${ramBuy > 0 ? 'var(--color-rose)' : 'inherit'}">${ramBuy}</strong></td>
                                <td>${ramBuy > 0 ? '<span class="badge badge-danger">Shortage</span>' : '<span class="badge badge-success">In Stock</span>'}</td>
                            </tr>
                            <tr style="background-color: rgba(239, 68, 68, 0.05)">
                                <td><strong>512GB NVMe SSD</strong></td>
                                <td><strong>${qty}</strong></td>
                                <td>${ssdStock}</td>
                                <td><strong style="color: var(--color-rose);">${ssdBuy}</strong></td>
                                <td><span class="badge badge-danger">Critical Reorder</span></td>
                            </tr>
                            <tr>
                                <td>15.6" IPS LCD Screen</td>
                                <td>${qty}</td>
                                <td>${displayStock}</td>
                                <td><strong style="color: ${displayBuy > 0 ? 'var(--color-rose)' : 'inherit'}">${displayBuy}</strong></td>
                                <td>${displayBuy > 0 ? '<span class="badge badge-danger">Shortage</span>' : '<span class="badge badge-success">In Stock</span>'}</td>
                            </tr>
                            <tr>
                                <td>US Backlit Keyboard</td>
                                <td>${qty}</td>
                                <td>${kbStock}</td>
                                <td><strong style="color: ${kbBuy > 0 ? 'var(--color-rose)' : 'inherit'}">${kbBuy}</strong></td>
                                <td>${kbBuy > 0 ? '<span class="badge badge-danger">Shortage</span>' : '<span class="badge badge-success">In Stock</span>'}</td>
                            </tr>
                            <tr>
                                <td>Intel Wi-Fi 6 AX201</td>
                                <td>${qty}</td>
                                <td>${wifiStock}</td>
                                <td><strong style="color: ${wifiBuy > 0 ? 'var(--color-rose)' : 'inherit'}">${wifiBuy}</strong></td>
                                <td>${wifiBuy > 0 ? '<span class="badge badge-danger">Shortage</span>' : '<span class="badge badge-success">In Stock</span>'}</td>
                            </tr>
                            <tr style="background-color: rgba(239, 68, 68, 0.05)">
                                <td><strong>Battery Cells</strong></td>
                                <td><strong>${qty * 6}</strong></td>
                                <td>${cellsStock}</td>
                                <td><strong style="color: var(--color-rose);">${cellsBuy}</strong></td>
                                <td><span class="badge badge-danger">Critical Reorder</span></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span style="color: var(--color-rose); font-size:12px; font-weight:600;"><i data-lucide="alert-circle" style="width:14px; vertical-align:middle;"></i> Focus Demo Action: Sourcing SSD component shortages (${ssdBuy} units)</span>
                    <button class="btn btn-primary" onclick="gotoProcStep(3)">Identify Suppliers <i data-lucide="arrow-right"></i></button>
                </div>
            `;
            break;
            
        case 3: // Find Suitable Suppliers
            html = `
                <div class="panel-header">
                    <div class="panel-title"><i data-lucide="search"></i> Step 3: Find Approved Partner Suppliers</div>
                    <span class="badge badge-info">Supplier Mapping</span>
                </div>
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:16px;">
                    Filtering verified suppliers registered in the enterprise directory that supply SSD components.
                </p>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:20px;">
                    <div class="proc-supplier-pill selected">
                        <div>
                            <strong>Samsung Electronics Ltd</strong><br>
                            <span style="font-size:11px; color:var(--text-secondary)">Verified components: SSD, RAM modules</span>
                        </div>
                        <span class="badge badge-success">Offers SSD</span>
                    </div>
                    <div class="proc-supplier-pill selected">
                        <div>
                            <strong>Kingston Sourcing Ltd</strong><br>
                            <span style="font-size:11px; color:var(--text-secondary)">Verified components: Storage, Memory Cards</span>
                        </div>
                        <span class="badge badge-success">Offers SSD</span>
                    </div>
                    <div class="proc-supplier-pill" style="opacity:0.5; cursor:not-allowed;">
                        <div>
                            <strong>Intel Microelectronics Corp</strong><br>
                            <span style="font-size:11px; color:var(--text-secondary)">Verified components: Silicon processors, WiFi modules</span>
                        </div>
                        <span class="badge badge-info">No SSD</span>
                    </div>
                    <div class="proc-supplier-pill" style="opacity:0.5; cursor:not-allowed;">
                        <div>
                            <strong>LG Display Co Ltd</strong><br>
                            <span style="font-size:11px; color:var(--text-secondary)">Verified components: Thin Film Panels</span>
                        </div>
                        <span class="badge badge-info">No SSD</span>
                    </div>
                </div>
                <div style="display:flex; justify-content:flex-end;">
                    <button class="btn btn-primary" onclick="gotoProcStep(4)">Proceed to Send RFQs <i data-lucide="arrow-right"></i></button>
                </div>
            `;
            break;
            
        case 4: // Send RFQs
            const rfqSsdQty = Math.max(100, qty - ssdStock);
            
            let buttonText = "Send RFQ to Sourcing Partners";
            let buttonClass = "btn-primary";
            if (procWizardState.rfqSent) {
                buttonText = "RFQs Dispatched via ActiveMQ Queue";
                buttonClass = "btn-success";
            }
            
            html = `
                <div class="panel-header">
                    <div class="panel-title"><i data-lucide="mail"></i> Step 4: Dispatch RFQ to Sourcing Partners</div>
                    <span class="badge badge-purple">ActiveMQ RFQ Queue</span>
                </div>
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:12px;">
                    Drafting and transmitting RFQ emails to approved SSD vendors (Samsung & Kingston) requesting cost & lead time bids.
                </p>
                <div class="proc-mail-editor" contenteditable="false">
To: bids@samsung.com, sales@kingston-tech.com
Subject: B2B Sourcing Quotation RFQ - SSD Components (Qty: ${rfqSsdQty})

Dear Corporate Partner Sourcing Representative,

Our manufacturing plant requires ${rfqSsdQty} NVMe SSD (512GB) components to fulfill an active B2B customer laptop order.

Target Delivery SLA: 15 Days
Specifications: M.2 NVMe PCIe Gen 4.0 Standard Form Factor

Please submit your formal quotation detailing your unit price (in ₹/USD) and dispatch lead times.

Best regards,
Global Sourcing Lead
Enterprise Manufacturing Management System (EMMS)
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <button class="btn ${buttonClass}" onclick="sendProcurementWizardRfqs()"><i data-lucide="send"></i> ${buttonText}</button>
                    ${procWizardState.rfqSent ? `<button class="btn btn-primary" onclick="gotoProcStep(5)">Review Supplier Bids <i data-lucide="arrow-right"></i></button>` : `<button class="btn btn-primary" disabled>Next Step <i data-lucide="arrow-right"></i></button>`}
                </div>
            `;
            break;
            
        case 5: // Compare Supplier Quotations
            html = `
                <div class="panel-header">
                    <div class="panel-title"><i data-lucide="git-pull-request"></i> Step 5: Compare Supplier Quotations</div>
                    <span class="badge badge-info">Quotation Comparison Matrix</span>
                </div>
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:16px;">
                    Comparing quotations received back from suppliers. Criteria focus on pricing, shipping speed, and previous performance score.
                </p>
                <div class="table-responsive" style="margin-bottom:20px;">
                    <table class="table-custom">
                        <thead>
                            <tr>
                                <th>Supplier Partner</th>
                                <th>Quoted Unit Price</th>
                                <th>Delivery SLA</th>
                                <th>Partner Rating</th>
                                <th>Quality Pass Score</th>
                                <th>Sourcing Remarks</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr style="border-left:3px solid var(--color-emerald)">
                                <td><strong>Samsung Electronics</strong></td>
                                <td><strong>₹4,300</strong></td>
                                <td>10 Days</td>
                                <td>⭐⭐⭐⭐ (4.5)</td>
                                <td>96%</td>
                                <td><span class="badge badge-success">Highly Feasible / Preferred SSD Partner</span></td>
                            </tr>
                            <tr style="border-left:3px solid var(--color-amber)">
                                <td><strong>Kingston Sourcing</strong></td>
                                <td><strong>₹4,100</strong></td>
                                <td>12 Days</td>
                                <td>⭐⭐⭐ (4.1)</td>
                                <td>91%</td>
                                <td><span class="badge badge-warning">Lowest Cost Option / Budget Sourcing</span></td>
                            </tr>
                            <tr style="border-left:3px solid var(--color-rose)">
                                <td><strong>Intel Micro Corp</strong></td>
                                <td><strong>₹4,500</strong></td>
                                <td>5 Days</td>
                                <td>⭐⭐⭐⭐⭐ (4.8)</td>
                                <td>98%</td>
                                <td><span class="badge badge-danger">High Speed / High Cost Option</span></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div style="display:flex; justify-content:flex-end;">
                    <button class="btn btn-primary" onclick="gotoProcStep(6)">Award Sourcing Contract <i data-lucide="arrow-right"></i></button>
                </div>
            `;
            break;
            
        case 6: // Select Best Supplier
            let selectedText = "Select Samsung (Recommended)";
            let selectedClass = "btn-success";
            if (procWizardState.selectedSupplier) {
                selectedText = `Supplier Selected: ${procWizardState.selectedSupplier}`;
                selectedClass = "btn-secondary";
            }
            
            html = `
                <div class="panel-header">
                    <div class="panel-title"><i data-lucide="check-square"></i> Step 6: Select Supplier Partner</div>
                    <span class="badge badge-info">Award Sourcing Decision</span>
                </div>
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:16px;">
                    Evaluate supplier scoring matrix based on **Lowest Cost**, **Delivery Time**, and **Quality Score** to select the optimum partner.
                </p>
                
                <div style="background-color:var(--bg-input); padding:16px; border: 1px solid var(--border-medium); border-radius: var(--radius-md); margin-bottom:20px;">
                    <h4 style="font-size:14px; margin-bottom:8px;"><i data-lucide="award" style="width:16px; vertical-align:middle;"></i> Sourcing Decision Analysis:</h4>
                    <p style="font-size:12px; color:var(--text-secondary); margin-bottom:12px;">
                        The procurement algorithm recommends **Samsung Electronics** for this contract. While ₹200 higher than Kingston per unit, their **96% Quality Rating** and status as **Preferred SSD Partner** reduces downstream assembly failure risks.
                    </p>
                    <div style="display:flex; gap:10px;">
                        <button class="btn btn-xs ${procWizardState.selectedSupplier === 'Samsung' ? 'btn-success' : 'btn-secondary'}" onclick="selectWizardSupplier('Samsung')">Select Samsung (Preferred)</button>
                        <button class="btn btn-xs ${procWizardState.selectedSupplier === 'Kingston' ? 'btn-success' : 'btn-secondary'}" onclick="selectWizardSupplier('Kingston')">Select Kingston (Budget)</button>
                        <button class="btn btn-xs ${procWizardState.selectedSupplier === 'Intel' ? 'btn-success' : 'btn-secondary'}" onclick="selectWizardSupplier('Intel')">Select Intel (Speed)</button>
                    </div>
                </div>

                <div style="display:flex; justify-content:flex-end;">
                    ${procWizardState.selectedSupplier ? `<button class="btn btn-primary" onclick="gotoProcStep(7)">Generate Purchase Order <i data-lucide="arrow-right"></i></button>` : `<button class="btn btn-primary" disabled>Next Step <i data-lucide="arrow-right"></i></button>`}
                </div>
            `;
            break;
            
        case 7: // Generate Purchase Order
            const reqQty = Math.max(100, qty - ssdStock);
            const unitPrice = procWizardState.selectedSupplier === 'Kingston' ? 4100 : (procWizardState.selectedSupplier === 'Intel' ? 4500 : 4300);
            const totalPoVal = reqQty * unitPrice;
            
            let poBtnText = "Authorise & Issue PO via ActiveMQ";
            let poBtnClass = "btn-primary";
            if (procWizardState.poGenerated) {
                poBtnText = "PO Issued successfully (PO-2026-1025)";
                poBtnClass = "btn-success";
            }
            
            html = `
                <div class="panel-header">
                    <div class="panel-title"><i data-lucide="file-text"></i> Step 7: Purchase Order Generation</div>
                    <span class="badge badge-success">ERP Document Issued</span>
                </div>
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:16px;">
                    Draft and authorize formal B2B contract document. Issuing updates database logs and pushes a message onto the ActiveMQ PO queue.
                </p>
                <div style="background-color: #060913; border: 1.5px solid var(--border-medium); border-radius: var(--radius-md); padding: 20px; font-family: monospace; color:#e2e8f0; font-size:12px; margin-bottom:20px;">
                    <div style="display:flex; justify-content:space-between; border-bottom:1px solid var(--border-light); padding-bottom:8px; margin-bottom:12px;">
                        <span><strong>PURCHASE ORDER: PO-2026-1025</strong></span>
                        <span>Date: 2026-07-14</span>
                    </div>
                    <div>
                        <strong>Issuer:</strong> EMMS Global Sourcing Headquarters<br>
                        <strong>Vendor Partner:</strong> ${procWizardState.selectedSupplier || 'Samsung'} Corporate Division<br>
                        <strong>Product Specs:</strong> 512GB NVMe SSD (M.2 Form Factor)<br>
                        <strong>Quantity:</strong> ${reqQty} Units<br>
                        <strong>Contract Unit Price:</strong> ₹${unitPrice.toLocaleString()}<br>
                        <strong>Gross Valuation:</strong> ₹${totalPoVal.toLocaleString()}<br>
                        <strong>Payment Terms:</strong> Net 30 days clearing
                    </div>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <button class="btn ${poBtnClass}" onclick="generateWizardPO()"><i data-lucide="check"></i> ${poBtnText}</button>
                    ${procWizardState.poGenerated ? `<button class="btn btn-primary" onclick="gotoProcStep(8)">Track Delivery Pipeline <i data-lucide="arrow-right"></i></button>` : `<button class="btn btn-primary" disabled>Next Step <i data-lucide="arrow-right"></i></button>`}
                </div>
            `;
            break;
            
        case 8: // Track Delivery
            const states = ["Ordered", "Accepted", "Manufacturing", "Shipped", "Received"];
            const currentIdx = states.indexOf(procWizardState.deliveryState);
            
            let timelineHtml = `
                <div style="display:flex; justify-content:space-between; margin-bottom:30px; position:relative; padding-top:10px;">
                    <div style="position:absolute; top:20px; left:0; width:100%; height:3px; background-color:var(--border-medium); z-index:1;"></div>
                    <div style="position:absolute; top:20px; left:0; width:${(currentIdx/4)*100}%; height:3px; background-color:var(--color-emerald); z-index:2; transition: width 0.3s ease;"></div>
            `;
            
            states.forEach((st, idx) => {
                const isActive = st === procWizardState.deliveryState;
                const isPassed = idx < currentIdx;
                let color = "var(--text-muted)";
                
                if (isActive) {
                    color = "var(--color-blue)";
                } else if (isPassed) {
                    color = "var(--color-emerald)";
                }
                
                timelineHtml += `
                    <div style="text-align:center; z-index:3; width:80px; font-size:11px; font-weight:600; color:${color};">
                        <div style="width:20px; height:20px; border-radius:50%; background-color:${isActive ? 'var(--color-blue)' : (isPassed ? 'var(--color-emerald)' : 'var(--bg-card)')}; border:2px solid ${isActive ? 'var(--color-blue)' : (isPassed ? 'var(--color-emerald)' : 'var(--border-medium)')}; margin:0 auto 8px; display:flex; align-items:center; justify-content:center;">
                            ${isPassed ? '<i data-lucide="check" style="width:12px; color:white;"></i>' : ''}
                        </div>
                        <div>${st}</div>
                    </div>
                `;
            });
            timelineHtml += `</div>`;
            
            html = `
                <div class="panel-header">
                    <div class="panel-title"><i data-lucide="truck"></i> Step 8: Track Supplier Delivery Progress</div>
                    <span class="badge badge-info">Active Pipeline Tracking</span>
                </div>
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:20px;">
                    Monitor the real-time shipping logs from your supplier. The tracking updates are driven by automated hooks.
                </p>
                
                ${timelineHtml}
                
                <div style="background-color:var(--bg-input); padding:16px; border:1px solid var(--border-medium); border-radius: var(--radius-md); margin-bottom:20px; text-align:center;">
                    <h5 style="margin-bottom:6px;">Simulate Logistics progression</h5>
                    <button class="btn btn-xs btn-primary" onclick="advanceWizardDeliveryState()">Advance Delivery State (+1 Stage)</button>
                </div>

                <div style="display:flex; justify-content:flex-end;">
                    ${procWizardState.deliveryState === "Received" ? `<button class="btn btn-primary" onclick="gotoProcStep(9)">Proceed to Receive Goods <i data-lucide="arrow-right"></i></button>` : `<button class="btn btn-primary" disabled>Next Step <i data-lucide="arrow-right"></i></button>`}
                </div>
            `;
            break;
            
        case 9: // Receive Goods
            let qcPassed = procWizardState.qualityChecked;
            let buyQty = Math.max(100, qty - ssdStock);
            
            html = `
                <div class="panel-header">
                    <div class="panel-title"><i data-lucide="package"></i> Step 9: Warehouse Receipt & Incoming Quality Check</div>
                    <span class="badge badge-warning">QA Inspections Deck</span>
                </div>
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:16px;">
                    Materials arrive at warehouse QA deck. Run automated inbound check testing packaging seal and hardware pin connections.
                </p>
                <div style="background-color:var(--bg-input); border: 1px solid var(--border-medium); border-radius: var(--radius-md); padding:16px; margin-bottom:20px;">
                    <div style="display:flex; align-items:center; gap:10px; margin-bottom:12px;">
                        <i data-lucide="box" style="color:var(--color-blue); width:28px; height:28px;"></i>
                        <div>
                            <strong>Lot arrived: SSD Shipment Lot PO-2026-1025</strong><br>
                            <span style="font-size:11px; color:var(--text-secondary)">Qty: ${buyQty} units / Supplier: ${procWizardState.selectedSupplier || 'Samsung'}</span>
                        </div>
                    </div>
                    
                    <div style="font-size:12px; display:flex; flex-direction:column; gap:6px;">
                        <div><input type="checkbox" id="qcCheck1" checked disabled> <label for="qcCheck1">Packaging integrity and seal verified</label></div>
                        <div><input type="checkbox" id="qcCheck2" checked disabled> <label for="qcCheck2">Gross count match PO order list</label></div>
                        <div><input type="checkbox" id="qcCheck3" ${qcPassed ? 'checked' : ''} disabled> <label for="qcCheck3">Diagnostics benchmark tests certified</label></div>
                    </div>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center;">
                    ${!qcPassed ? `<button class="btn btn-success" onclick="approveWizardReceipt()"><i data-lucide="check-circle"></i> Run Diagnostics & Approve Receipt</button>` : `<span class="badge badge-success"><i data-lucide="check" style="width:14px;"></i> Goods Received & Stock Updated</span>`}
                    ${qcPassed ? `<button class="btn btn-primary" onclick="gotoProcStep(10)">Evaluate Supplier Performance <i data-lucide="arrow-right"></i></button>` : `<button class="btn btn-primary" disabled>Next Step <i data-lucide="arrow-right"></i></button>`}
                </div>
            `;
            break;
            
        case 10: // Evaluate Supplier Performance
            const activeSup = (procWizardState.selectedSupplier || "Samsung").toLowerCase();
            let partnerId = activeSup === "samsung" ? "samsung" : (activeSup === "intel" ? "intel" : "kingston");
            const metrics = procWizardState.supplierMetrics[partnerId] || procWizardState.supplierMetrics.samsung;
            
            html = `
                <div class="panel-header">
                    <div class="panel-title"><i data-lucide="trending-up"></i> Step 10: Evaluate Supplier Performance Scorecard</div>
                    <span class="badge badge-success">Vendor Review Locked</span>
                </div>
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:20px;">
                    Review historical delivery reliability metrics and pass quality ratios for the selected vendor **${metrics.name}**.
                </p>
                
                <div class="proc-perf-grid">
                    <div class="proc-perf-item">
                        <div class="proc-perf-label">On-Time Delivery</div>
                        <div class="proc-perf-value" style="color:var(--color-emerald)">${metrics.onTime}%</div>
                    </div>
                    <div class="proc-perf-item">
                        <div class="proc-perf-label">Average Delay</div>
                        <div class="proc-perf-value" style="color:var(--color-amber)">${metrics.avgDelay} Days</div>
                    </div>
                    <div class="proc-perf-item">
                        <div class="proc-perf-label">Parts Defect Ratio</div>
                        <div class="proc-perf-value" style="color:var(--color-rose)">${metrics.rejectRate}%</div>
                    </div>
                    <div class="proc-perf-item">
                        <div class="proc-perf-label">Supplier Rating</div>
                        <div class="proc-perf-value" style="color:var(--color-blue)">${metrics.rating} ★</div>
                    </div>
                </div>

                <div style="background-color:rgba(16, 185, 129, 0.05); padding:16px; border:1px solid rgba(16, 185, 129, 0.2); border-radius: var(--radius-md); text-align:center; margin-bottom:20px;">
                    <h5 style="color:var(--color-emerald); font-weight:700;"><i data-lucide="check-circle" style="width:16px; vertical-align:middle; margin-right:4px;"></i> Procurement Cycle Fully Locked</h5>
                    <p style="font-size:12px; color:var(--text-secondary); margin-top:4px;">
                        Required stocks for order ${orderId} successfully sourced, certified, and entered into inventory storage. Order ready for assembly queue.
                    </p>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <button class="btn btn-secondary" onclick="loadProcurementWizardOrder('DEMO-500')">Reset Demo Run</button>
                    <button class="btn btn-primary" onclick="switchRole('admin')">Return to Enterprise Overview</button>
                </div>
            `;
            break;
    }
    
    worksheet.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
}

function sendProcurementWizardRfqs() {
    procWizardState.rfqSent = true;
    
    // Add to ActiveMQ queues representation
    db.activeMQ["Purchase Order Queue"]++;
    saveDb("activeMQ");
    
    logAudit("PROCUREMENT_MANAGER", "procurement", "WIZ_SEND_RFQ", `Procurement Workspace: Dispatched RFQ emails for SSD components shortage to Samsung & Kingston via ActiveMQ RFQ Queue.`);
    sendJmsNotification("RFQ Queue", `Sourced RFQ sent for SSDs shortage (Order: ${procWizardState.activeOrderId})`);
    
    showToast("RFQs Dispatched", "RFQ emails pushed successfully to ActiveMQ queue topic.", "success");
    renderProcStepWorksheet();
}

function selectWizardSupplier(supName) {
    procWizardState.selectedSupplier = supName;
    showToast("Supplier Selected", `${supName} designated as the primary vendor.`, "success");
    renderProcStepWorksheet();
}

function generateWizardPO() {
    if (procWizardState.poGenerated) return;
    
    procWizardState.poGenerated = true;
    
    // Push PO record to global database purchase orders
    const poId = `PO-2026-1025`;
    const reqQty = Math.max(100, procWizardState.qty - (db.inventory["comp-ssd"] || 0));
    const unitPrice = procWizardState.selectedSupplier === 'Kingston' ? 4100 : (procWizardState.selectedSupplier === 'Intel' ? 4500 : 4300);
    
    db.purchaseOrders.push({
        id: poId,
        rfqId: procWizardState.activeOrderId,
        supplierId: procWizardState.selectedSupplier.toLowerCase() === "samsung" ? "samsung" : (procWizardState.selectedSupplier.toLowerCase() === "intel" ? "intel" : "kingston"),
        componentId: "comp-ssd",
        componentName: "512GB NVMe SSD",
        qty: reqQty,
        unitPrice: unitPrice,
        status: "Sent",
        trackingNumber: "",
        invoiceUploaded: false
    });
    saveDb("purchaseOrders");
    
    logAudit("PROCUREMENT_MANAGER", "procurement", "WIZ_ISSUE_PO", `Procurement Workspace: Authorized and generated formal Purchase Order contract PO-2026-1025 for ${reqQty} SSDs.`);
    sendJmsNotification("Purchase Order Queue", `PO-2026-1025 dispatched to supplier Partner Hub`);
    
    showToast("PO Issued", "PO added to flat database logs. Pushed onto Supplier PO Queue.", "success");
    renderProcStepWorksheet();
}

function advanceWizardDeliveryState() {
    const states = ["Ordered", "Accepted", "Manufacturing", "Shipped", "Received"];
    const currentIdx = states.indexOf(procWizardState.deliveryState);
    
    if (currentIdx < states.length - 1) {
        const newState = states[currentIdx + 1];
        procWizardState.deliveryState = newState;
        
        // Find PO in database and update
        const po = db.purchaseOrders.find(p => p.id === "PO-2026-1025");
        if (po) {
            po.status = newState === "Received" ? "Delivered" : (newState === "Shipped" ? "Shipped" : "Accepted");
            if (newState === "Shipped") {
                po.trackingNumber = `DHL-SIM-WIZ-${Math.floor(100000 + Math.random() * 900000)}`;
            }
            saveDb("purchaseOrders");
        }
        
        logAudit("SUPPLIER", "supplier", "WIZ_DELIVERY_STAGE", `Procurement Workspace: Supplier updated PO-2026-1025 delivery status to ${newState}.`);
        showToast("Logistics Update", `Delivery status transitioned to: ${newState}`, "info");
        renderProcStepWorksheet();
    }
}

function approveWizardReceipt() {
    procWizardState.qualityChecked = true;
    
    // Add component quantity to inventory stock!
    const reqQty = Math.max(100, procWizardState.qty - (db.inventory["comp-ssd"] || 0));
    db.inventory["comp-ssd"] += reqQty;
    saveDb("inventory");
    
    // Update PO in database
    const po = db.purchaseOrders.find(p => p.id === "PO-2026-1025");
    if (po) {
        po.status = "QC Checked";
        saveDb("purchaseOrders");
    }
    
    // Advance global order status in db if it matches
    const rfq = db.rfqs.find(r => r.id === procWizardState.activeOrderId);
    if (rfq) {
        // If internal components also ready, advance to ready for assembly
        const mfgDone = db.manufacturing.find(m => m.rfqId === rfq.id && m.status === "Completed");
        if (mfgDone) {
            rfq.status = "READY_FOR_ASSEMBLY";
        } else {
            rfq.status = "INCOMING_QC_PASSED";
        }
        saveDb("rfqs");
    }
    
    logAudit("QUALITY_ASSURANCE", "quality", "WIZ_RECEIPT_QC", `Procurement Workspace: QA verified incoming SSD lot PO-2026-1025. Approved and added ${reqQty} units to warehouse stock.`);
    sendJmsNotification("Quality Queue", `QA passed lot PO-2026-1025. Stock updated.`);
    showToast("Receipt Approved", `QC Diagnostics passed. Stock ledger added: +${reqQty} SSDs.`, "success");
    
    updateCharts();
    renderProcStepWorksheet();
}

