class NDICamera {
    constructor() {
        this.videoElement = document.getElementById('camera-feed');
        this.zoomSlider = document.getElementById('zoom-slider');
        this.uiLayer = document.getElementById('ui-layer');
        this.stream = null;
        this.videoTrack = null;
        this.imageCapture = null;
        this.capabilities = {};
        this.isCleanMode = false;
        this.isTorchOn = false;

        // Defaults
        this.constraints = {
            video: {
                facingMode: { ideal: 'environment' },
                width: { ideal: 1920 },
                height: { ideal: 1080 }
            },
            audio: false // NDI typically handles audio separately or we can add it later
        };

        this.init();
    }

    async init() {
        await this.startCamera();
        this.setupEventListeners();
        this.requestWakeLock();
    }

    async startCamera() {
        try {
            this.stream = await navigator.mediaDevices.getUserMedia(this.constraints);
            this.videoElement.srcObject = this.stream;

            // Get Track & Capabilities
            this.videoTrack = this.stream.getVideoTracks()[0];
            this.capabilities = this.videoTrack.getCapabilities();

            // Setup Zoom if available
            if (this.capabilities.zoom) {
                this.zoomSlider.min = this.capabilities.zoom.min;
                this.zoomSlider.max = this.capabilities.zoom.max;
                this.zoomSlider.step = this.capabilities.zoom.step;
                this.zoomSlider.value = 1;
            } else {
                // Determine if we should hide or fake zoom
                // For now, let's keep it but maybe disable if really unsupported
                // this.zoomSlider.disabled = true;
            }

            // ImageCapture for advanced zoom/focus (optional, Chrome mostly)
            if (window.ImageCapture) {
                this.imageCapture = new ImageCapture(this.videoTrack);
            }

            console.log('Camera started', this.capabilities);
            this.updateStatusDisplay();

        } catch (err) {
            console.error('Error starting camera:', err);
            alert('Failed to access camera. Please ensure permissions are granted.');
        }
    }

    setupEventListeners() {
        // Zoom
        this.zoomSlider.addEventListener('input', (e) => this.handleZoom(e.target.value));

        // Clean Feed Toggle
        document.getElementById('shutter-btn').addEventListener('click', () => this.toggleCleanMode());

        // Grid Toggle
        document.getElementById('grid-btn').addEventListener('click', () => {
            document.getElementById('grid-overlay').classList.toggle('hidden');
        });

        // Torch Toggle
        document.getElementById('torch-btn').addEventListener('click', () => this.toggleTorch());


        // Settings Toggle
        document.getElementById('settings-btn').addEventListener('click', () => {
            document.getElementById('settings-modal').classList.remove('hidden');
        });
        document.getElementById('close-settings').addEventListener('click', () => {
            document.getElementById('settings-modal').classList.add('hidden');
        });

        // Switch Camera
        document.getElementById('camera-switch-btn').addEventListener('click', () => this.switchCamera());

        // Restore UI on tap if clean mode is on
        document.body.addEventListener('click', (e) => {
            if (this.isCleanMode && !e.target.closest('button')) {
                this.toggleCleanMode();
            }
        });
    }

    async handleZoom(value) {
        if (this.videoTrack && this.capabilities.zoom) {
            try {
                await this.videoTrack.applyConstraints({
                    advanced: [{ zoom: parseFloat(value) }]
                });
            } catch (err) {
                console.warn('Zoom failed:', err);
            }
        } else {
            // CSS Fallback (Simple crop/scale) - not ideal for NDI quality but better than nothing
            this.videoElement.style.transform = `translate(-50%, -50%) scale(${value})`;
        }
    }

    toggleCleanMode() {
        this.isCleanMode = !this.isCleanMode;
        if (this.isCleanMode) {
            this.uiLayer.classList.add('clean-mode');
        } else {
            this.uiLayer.classList.remove('clean-mode');
        }
    }

    async toggleTorch() {
        if (this.videoTrack && this.capabilities.torch) {
            this.isTorchOn = !this.isTorchOn;
            try {
                await this.videoTrack.applyConstraints({
                    advanced: [{ torch: this.isTorchOn }]
                });

                // Toggle Button State
                const btn = document.getElementById('torch-btn');
                btn.style.background = this.isTorchOn ? 'var(--accent)' : 'var(--glass-bg)';

            } catch (err) {
                console.warn('Torch toggle failed:', err);
                this.isTorchOn = !this.isTorchOn; // Revert
            }
        } else {
            alert('Flash/Torch not available on this device/camera.');
        }
    }

    async switchCamera() {
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
        }

        const currentFacing = this.constraints.video.facingMode === 'user' ? 'user' : 'environment';
        const newFacing = currentFacing === 'user' ? 'environment' : 'user';

        this.constraints.video.facingMode = { ideal: newFacing };
        await this.startCamera();
    }

    async requestWakeLock() {
        try {
            if ('wakeLock' in navigator) {
                this.wakeLock = await navigator.wakeLock.request('screen');
                console.log('Wake Lock active');

                // Re-request on visibility change
                document.addEventListener('visibilitychange', async () => {
                    if (this.wakeLock !== null && document.visibilityState === 'visible') {
                        this.wakeLock = await navigator.wakeLock.request('screen');
                    }
                });
            }
        } catch (err) {
            console.log('Wake Lock not supported or failed');
        }
    }

    updateStatusDisplay() {
        const settings = this.videoTrack.getSettings();
        if (settings.height) {
            let label = 'HD';
            if (settings.height >= 2160) label = '4K';
            else if (settings.height >= 1080) label = '1080p';
            else if (settings.height >= 720) label = '720p';

            document.getElementById('res-indicator').innerText = label;
        }

        if (settings.frameRate) {
            document.getElementById('fps-indicator').innerText = Math.round(settings.frameRate) + 'fps';
        }
    }
}

// Initialize
window.addEventListener('DOMContentLoaded', () => {
    window.app = new NDICamera();
});
