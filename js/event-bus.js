class EventBusClass {
    constructor() {
        this.listeners = {};
    }
    
    on(event, callback) {
        if (!this.listeners[event]) this.listeners[event] = [];
        this.listeners[event].push(callback);
    }
    
    off(event, callback) {
        if (!this.listeners[event]) return;
        this.listeners[event] = this.listeners[event].filter(l => l !== callback);
    }

    emit(event, data) {
        if (!this.listeners[event]) return;
        this.listeners[event].forEach(cb => {
            try { cb(data); } catch (e) { console.error('EventBus error:', e); }
        });
    }

    clearGroup(prefix) {
        for (let event in this.listeners) {
            if (event.startsWith(prefix)) {
                this.listeners[event] = [];
            }
        }
    }
}

export const EventBus = new EventBusClass();
