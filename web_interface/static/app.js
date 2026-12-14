
"use strict";

// ==========================================
// IOT ERROR DETECTION DASHBOARD
// Complete monitoring interface
// ==========================================


// ==========================================
// HTML SAFETY
// ==========================================

function escapeHTML(char) {
    return char.replace(/[&<>"']/g, symbol => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[symbol]);
}


// ==========================================
// CHARACTER DIFFERENCE HIGHLIGHTING
// ==========================================

function highlightDifferences(original, received) {
    const m = original.length;
    const n = received.length;

    const dp = Array.from({ length: m + 1 }, () =>
        Array(n + 1).fill(0)
    );

    for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
            dp[i][j] = original[i] === received[j]
                ? 1 + dp[i + 1][j + 1]
                : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
    }

    let i = 0;
    let j = 0;
    let originalHTML = "";
    let receivedHTML = "";

    while (i < m || j < n) {
        if (
            i < m &&
            j < n &&
            original[i] === received[j]
        ) {
            const char = escapeHTML(original[i]);

            originalHTML += char;
            receivedHTML += char;

            i++;
            j++;
        } else if (
            i < m &&
            (
                j >= n ||
                dp[i + 1][j] >= dp[i][j + 1]
            )
        ) {
            originalHTML +=
                `<span class="error-char">${escapeHTML(original[i])}</span>`;

            i++;
        } else {
            receivedHTML +=
                `<span class="new-char">${escapeHTML(received[j])}</span>`;

            j++;
        }
    }

    return { originalHTML, receivedHTML };
}


// ==========================================
// DASHBOARD STATE
// ==========================================

const stats = {
    total: 0,
    clean: 0,
    corrupted: 0,

    parity: { detected: 0, tested: 0 },
    two_d: { detected: 0, tested: 0 },
    hamming: { detected: 0, tested: 0 }
};

const elements = {
    transmitButton: document.getElementById("transmit-btn"),
    status: document.getElementById("connection-status"),
    log: document.getElementById("transmission-log"),
    clearLog: document.getElementById("clear-log-btn")
};


// ==========================================
// TIME AND LIVE LOG
// ==========================================

function getCurrentTime() {
    return new Date().toLocaleTimeString("en-GB", {
        hour12: false
    });
}

function addLogEntry(event, result, className) {
    const entry = document.createElement("div");
    entry.className = "log-entry";

    const time = document.createElement("span");
    time.textContent = getCurrentTime();

    const description = document.createElement("span");
    description.textContent = event;

    const status = document.createElement("span");
    status.textContent = result;
    status.className = className;

    entry.append(time, description, status);

    elements.log.prepend(entry);

    while (elements.log.children.length > 50) {
        elements.log.lastElementChild.remove();
    }
}

elements.clearLog.addEventListener("click", () => {
    elements.log.replaceChildren();

    addLogEntry(
        "Transmission history cleared",
        "CLEARED",
        "log-neutral"
    );
});


// ==========================================
// 05 / LIVE STATISTICS
// ==========================================

function updateStatistics() {
    document.getElementById("total-transmissions").textContent =
        stats.total;

    document.getElementById("clean-packets").textContent =
        stats.clean;

    document.getElementById("corrupted-packets").textContent =
        stats.corrupted;

    const rate = stats.total
        ? (stats.corrupted / stats.total) * 100
        : 0;

    document.getElementById("corruption-rate").textContent =
        `${rate.toFixed(1)}%`;

    updateAnalytics();
}


// ==========================================
// 07 / PERFORMANCE ANALYTICS
// ==========================================

function updateOneAnalytics(name, data, id) {
    const rate = data.tested
        ? (data.detected / data.tested) * 100
        : 0;

    document.getElementById(`${id}-rate`).textContent =
        `${rate.toFixed(1)}%`;

    document.getElementById(`${id}-bar`).style.width =
        `${rate}%`;

    document.getElementById(`${id}-count`).textContent =
        `${data.detected} detected / ${data.tested} corrupted tests`;
}

function updateAnalytics() {
    updateOneAnalytics("Parity", stats.parity, "parity");
    updateOneAnalytics("2D Parity", stats.two_d, "two-d");
    updateOneAnalytics("Hamming", stats.hamming, "hamming");
}

function recordAnalytics(result, corrupted) {
    if (!corrupted) return;

    const methods = [
        ["parity", result.results.parity],
        ["two_d", result.results.two_d],
        ["hamming", result.results.hamming]
    ];

    methods.forEach(([name, method]) => {
        stats[name].tested++;

        if (!method.ok) {
            stats[name].detected++;
        }
    });
}


// ==========================================
// 06 / NETWORK VISUALIZATION
// ==========================================

const networkNodes = [
    document.getElementById("sensor-node"),
    document.getElementById("gateway-node"),
    document.getElementById("monitor-node")
];

const networkMessage = document.getElementById("network-message");

const networkConnections =
    document.querySelectorAll(".network-connection");

function resetNetwork() {
    networkNodes.forEach(node => {
        node.classList.remove("node-active", "node-complete");
        node.querySelector(".node-state").textContent = "STANDBY";
    });

    networkConnections.forEach(connection => {
        connection.classList.remove("connection-active");
    });
}

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function animateNetwork() {
    resetNetwork();

    const stages = [
        "SENSOR TRANSMITTING DATA...",
        "GATEWAY PROCESSING PACKET...",
        "MONITOR ANALYZING INTEGRITY..."
    ];

    for (let i = 0; i < networkNodes.length; i++) {
        const node = networkNodes[i];

        node.classList.add("node-active");
        node.querySelector(".node-state").textContent = "PROCESSING";

        networkMessage.textContent = stages[i];

        await wait(350);

        node.classList.remove("node-active");
        node.classList.add("node-complete");

        node.querySelector(".node-state").textContent = "COMPLETE";

        if (networkConnections[i]) {
            networkConnections[i].classList.add("connection-active");
        }

        await wait(200);
    }
}

function finishNetwork(success) {
    networkMessage.textContent = success
        ? "PACKET ANALYSIS COMPLETED"
        : "TRANSMISSION FAILED";
}


// ==========================================
// 08 / PACKET INSPECTOR
// ==========================================

function inspectPacket(packet, sensorId, payload) {
    document.getElementById("packet-sensor").textContent =
        sensorId || "--";

    document.getElementById("packet-length").textContent =
        `${new TextEncoder().encode(packet).length} BYTES`;

    document.getElementById("packet-raw").textContent =
        packet || "No packet available.";

    const fields = document.getElementById("packet-fields");
    fields.replaceChildren();

    if (!packet) {
        fields.textContent = "No packet inspected yet.";
        return;
    }

    const parts = packet.split("|");

    const entries = [
        ["Sensor ID", parts[0] || "Unavailable"],
        ["Received Payload", payload || "Unavailable"],
        ["Control Information", parts.slice(2).join("|") || "Unavailable"]
    ];

    entries.forEach(([label, value]) => {
        const row = document.createElement("div");
        row.className = "packet-field-row";

        const heading = document.createElement("strong");
        heading.textContent = label;

        const content = document.createElement("code");
        content.textContent = value;

        row.append(heading, content);
        fields.append(row);
    });
}


// ==========================================
// 03 / DETECTION REPORTS
// ==========================================

function setDetectionResult(id, method, name) {
    const resultElement = document.getElementById(`${id}-result`);
    const detailElement = document.getElementById(`${id}-detail`);

    resultElement.textContent = method.ok
        ? "PASS — Integrity verified"
        : "ERROR DETECTED";

    resultElement.className = method.ok
        ? "status-pass"
        : "status-error";

    const details = Array.isArray(method.details)
        ? method.details
        : [];

    detailElement.textContent = details.join(" | ") ||
        `${name} analysis completed.`;
}

function showCorrectionReport(results) {
    const container = document.getElementById("correction-report");
    container.replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent = "CORRECTION ANALYSIS";

    container.append(heading);

    const reports = [
        {
            name: "2D Parity",
            correction: results.two_d.corrected_data,
            explanation: results.two_d.details
        },
        {
            name: "Hamming Code",
            correction: results.hamming.corrected_data,
            explanation: results.hamming.details
        }
    ];

    reports.forEach(report => {
        const section = document.createElement("div");
        section.className = "correction-item";

        const title = document.createElement("strong");
        title.textContent = report.name;

        const message = document.createElement("p");

        if (report.correction !== null &&
            report.correction !== undefined) {

            message.textContent =
                `Corrected data: ${report.correction}`;

        } else {
            const correctionLine = report.explanation.find(line =>
                /NOT possible|not correctable|could even correct|single-bit error/i.test(line)
            );

            message.textContent =
                correctionLine || "No correction data returned.";
        }

        section.append(title, message);
        container.append(section);
    });
}


// ==========================================
// INJECTION METHOD LABELS
// ==========================================

const injectionNames = {
    none: "No Error",
    bitflip: "Bit Flip",
    substitute: "Character Substitution",
    insert: "Character Insertion"
};


// ==========================================
// TRANSMISSION FUNCTION
// ==========================================

elements.transmitButton.addEventListener("click", async () => {

    const data = document.getElementById("sensor-data").value;
    const injection = document.getElementById("injection").value;

    elements.status.textContent = "TRANSMITTING...";
    elements.status.className = "transmitting";

    elements.transmitButton.disabled = true;

    addLogEntry(
        `${injectionNames[injection]} transmission started`,
        "SENDING",
        "log-pending"
    );

    // Start visual route
    const networkAnimation = animateNetwork();

    try {
        const response = await fetch("/api/transmit", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                data: data,
                injection: injection
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Transmission failed");
        }

        if (!result.results || !result.packet) {
            throw new Error("Incomplete response from Flask backend.");
        }

        await networkAnimation;

        // ----------------------------------
        // TRANSMISSION RESULTS
        // ----------------------------------

        const highlighted = highlightDifferences(
            result.original_data,
            result.received_data
        );

        document.getElementById("original-data").innerHTML =
            highlighted.originalHTML;

        document.getElementById("received-data").innerHTML =
            highlighted.receivedHTML;

        document.getElementById("error-info").textContent =
            result.injection_info || "No error injected.";

        // ----------------------------------
        // DETECTION RESULTS
        // ----------------------------------

        setDetectionResult(
            "parity",
            result.results.parity,
            "Parity Bit"
        );

        setDetectionResult(
            "two-d",
            result.results.two_d,
            "2D Parity"
        );

        setDetectionResult(
            "hamming",
            result.results.hamming,
            "Hamming Code"
        );

        showCorrectionReport(result.results);

        // ----------------------------------
        // PACKET INSPECTOR
        // ----------------------------------

        inspectPacket(
            result.packet,
            result.sensor_id,
            result.received_data
        );

        // ----------------------------------
        // STATISTICS AND ANALYTICS
        // ----------------------------------

        const corrupted =
            result.original_data !== result.received_data;

        stats.total++;

        if (corrupted) {
            stats.corrupted++;
        } else {
            stats.clean++;
        }

        recordAnalytics(result, corrupted);
        updateStatistics();

        // ----------------------------------
        // FINAL STATUS AND LOG
        // ----------------------------------

        elements.status.textContent = corrupted
            ? "CORRUPTED DATA RECEIVED"
            : "TRANSMISSION COMPLETE";

        elements.status.className = corrupted
            ? "status-error"
            : "status-online";

        finishNetwork(true);

        addLogEntry(
            `${injectionNames[injection]} — ${result.sensor_id}`,
            corrupted ? "CORRUPTED" : "CLEAN",
            corrupted ? "log-error" : "log-success"
        );

    } catch (error) {

        await networkAnimation.catch(() => {});

        elements.status.textContent = "TRANSMISSION FAILED";
        elements.status.className = "status-error";

        document.getElementById("error-info").textContent =
            error.message;

        finishNetwork(false);

        addLogEntry(
            error.message,
            "FAILED",
            "log-error"
        );

        console.error("Dashboard error:", error);

    } finally {
        elements.transmitButton.disabled = false;
    }
});


// ==========================================
// INITIALIZATION
// ==========================================

updateStatistics();

addLogEntry(
    "Monitoring interface initialized",
    "READY",
    "log-success"
);
