// Circuit Breaker Demo - Frontend JavaScript
// Handles user interactions and API calls

class CircuitBreakerDemo {
    constructor() {
        this.baseUrl = '';
        this.init();
    }

    init() {
        // Set up event listeners for buttons
        this.setupEventListeners();
        
        // Auto-refresh status every 5 seconds
        setInterval(() => this.updateStatus(), 5000);
        this.updateStatus();
    }

    setupEventListeners() {
        // Add event listeners to buttons
        const buttons = {
            'btn-user': () => this.testUser(),
            'btn-users': () => this.testUsers(),
            'btn-stats': () => this.testStats(),
            'btn-enable-failures': () => this.enableFailures(),
            'btn-disable-failures': () => this.disableFailures(),
            'btn-refresh': () => this.checkStatus()
        };

        Object.entries(buttons).forEach(([id, handler]) => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener('click', handler);
            }
        });
    }

    async makeRequest(endpoint) {
        try {
            const response = await fetch(endpoint);
            const data = await response.json();
            this.displayResponse(data);
            this.updateStatusDisplay(data);
        } catch (error) {
            this.displayResponse({ error: error.message });
        }
    }

    async testUser() {
        await this.makeRequest('/api/users/123');
    }

    async testUsers() {
        await this.makeRequest('/api/users?page=1&limit=5');
    }

    async testStats() {
        await this.makeRequest('/api/stats');
    }

    async enableFailures() {
        await this.makeRequest('/api/backend/failure-config?enabled=true');
    }

    async disableFailures() {
        await this.makeRequest('/api/backend/failure-config?enabled=false');
    }

    async checkStatus() {
        await this.makeRequest('/health');
    }

    displayResponse(data) {
        const responseElement = document.getElementById('response');
        if (responseElement) {
            responseElement.textContent = JSON.stringify(data, null, 2);
        }
    }

    updateStatusDisplay(data) {
        const statusDiv = document.getElementById('status');
        if (statusDiv) {
            if (data.fallback) {
                statusDiv.className = 'status fallback';
            } else if (data.success) {
                statusDiv.className = 'status healthy';
            } else {
                statusDiv.className = 'status unhealthy';
            }
        }
    }

    async updateStatus() {
        try {
            const response = await fetch('/health');
            const data = await response.json();
            
            const cbStatusElement = document.getElementById('cb-status');
            const backendHealthElement = document.getElementById('backend-health');
            
            if (cbStatusElement) {
                cbStatusElement.textContent = data.circuitBreaker.state;
            }
            
            if (backendHealthElement) {
                backendHealthElement.textContent = 
                    data.circuitBreaker.state === 'closed' ? 'Healthy' : 'Degraded';
            }
        } catch (error) {
            const cbStatusElement = document.getElementById('cb-status');
            const backendHealthElement = document.getElementById('backend-health');
            
            if (cbStatusElement) cbStatusElement.textContent = 'Error';
            if (backendHealthElement) backendHealthElement.textContent = 'Unknown';
        }
    }
}

// Initialize the demo when page loads
document.addEventListener('DOMContentLoaded', () => {
    window.circuitBreakerDemo = new CircuitBreakerDemo();
});