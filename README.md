# Macra Rider Module 🛵💨

[![React Native](https://img.shields.io/badge/React%20Native-0.88.1-61DAFB?logo=react&logoColor=black)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-~58.0-black?logo=expo&logoColor=white)](https://expo.dev/)
[![Expo Router](https://img.shields.io/badge/Expo%20Router-v58-black)](https://docs.expo.dev/router/introduction/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

The official **Macra Rider Module** — a mobile-first, high-performance delivery partner application built with **Expo**, **React Native**, and **Expo Router**. Designed specifically for quick-commerce and cloud kitchen delivery riders with fluid transitions, responsive layouts, high-contrast typography, and intuitive multi-order workflows.

---

## 🌟 Key Highlights & Features

- **⚡ Fluid Rider Onboarding & Authentication**
  - Animated splash screen featuring city skyline and delivery scooter motion.
  - Mobile number sign-in with instant 6-digit OTP verification and demo auto-fill support.
- **🛰️ High-Precision Real-Time Location Services (iOS, Android & Web)**
  - True high-precision GPS positioning with `expo-location` and `expo-task-manager` (`Accuracy.BestForNavigation`).
  - **Browser Background Location Tracking**: Unthrottled Web Worker timer and Page Visibility API to maintain accurate GPS updates even when tabs are backgrounded or minimized.
  - Live dynamic distance & ETA calculation based on real-time rider coordinates using the Haversine formula.
- **🔔 Foreground & Background Notifications (Firebase Cloud Messaging & Push)**
  - Push and local notification pipeline via `expo-notifications` with Android notification channels (`macra-dispatch`, `macra-chat`).
  - Web Notification API fallback for desktop/mobile browsers.
  - Automatic dispatch alerts for new assignments, kitchen pickups, and doorstep arrivals.
- **🌐 Live Network Telemetry (Ethernet, Wi-Fi, Cellular)**
  - Real-time connection monitoring with `expo-network` and browser connection telemetry.
  - Visual status chips indicating live GPS precision (±Xm) and active network interface.
- **📊 Shift Dashboard & Live Availability**
  - Interactive online/offline toggle to pause or resume shifts.
  - Real-time shift metrics: Active assignments, completed orders, and daily earnings breakdown.
- **📦 Smart Multi-Order Assignment & Pickup**
  - Assignment overview with consolidated kitchen pickups and customer stops.
  - **Rider's Choice Pickup Checklist**: Select 1 or multiple orders to collect at the kitchen.
  - Integrated navigation links for one-tap Google Maps directions.
- **🗺️ Live Turn-by-Turn Delivery Tracking**
  - Native map visualization with order sequence markers, distance, and ETA estimation.
  - Doorstep arrival alerts and customer delivery details.
- **💬 In-App Customer & Dispatch Chat**
  - Direct communication with one-tap quick reply chips (e.g., *"Arriving in 2 minutes"*, *"At your doorstep"*).
  - Quick-dial customer support and kitchen hotline.
- **✅ Frictionless Delivery Verification**
  - One-tap handover confirmation without blocking rider flow.
  - Animated celebratory delivery completion screen with spring tick ripple effects.
- **👤 Comprehensive Rider Profile**
  - Service zone, vehicle registration, emergency contact, and customer rating.
  - Complete daily delivery history log and secure logout confirmation.

---

## 🎨 Design System & Foundations

The UI follows the official **Macra Design Foundations**:

| Token | Value | Purpose |
| :--- | :--- | :--- |
| **Primary** | `#FF2B85` (Neon Pink) | Brand identity, primary CTAs, active switch states |
| **Canvas** | `#FFFBFC` (Snow) | Clean, high-contrast application canvas |
| **Pastel Petal** | `#FFCAE4` | Badge backgrounds, subtle borders, soft tints |
| **Ink** | `#17191C` (Dark Charcoal) | High-contrast readable typography |
| **Muted** | `#676E79` (Neutral Grey) | Secondary descriptions, timestamps, subheadings |
| **Radius Scale**| `8px` · `12px` · `16px` · `24px` · `9999px` (Pill) | Consistent touch target geometry |
| **Elevation** | Soft 0/4/16 shadows (6% tint) | Subtle depth without visual clutter |

---

## 📱 Application Flow & Journey

The rider experience is structured across 12 connected stages:

```mermaid
flowchart LR
    A["01. Splash"] --> B["02. Sign In"]
    B --> C["03. OTP Verify"]
    C --> D["04. Shift Dashboard"]
    D --> E["05. Orders List"]
    E --> F["06. Order Details"]
    F --> G["07. To Kitchen"]
    G --> H["08. Confirm Pickup"]
    H --> I["09. Live Route"]
    I --> J["10. Customer Chat"]
    I --> K["11. Delivery Success"]
    D --> L["12. Rider Profile"]
```

---

## 🚀 Getting Started

### Prerequisites

Ensure you have the following installed on your machine:
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [npm](https://www.npmjs.com/) or [yarn](https://yarnpkg.com/)
- [Expo Go](https://expo.dev/go) app on your mobile device (iOS / Android) or an emulator.

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/MACRA-IN/Macra_Rider_Module.git
   cd Macra_Rider_Module
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the development server**:
   ```bash
   npx expo start
   ```

4. **Run on your target platform**:
   - **Web**: Press `w` in the terminal or run `npm run web`
   - **Android**: Press `a` in the terminal (requires Android Studio / device connected)
   - **iOS**: Press `i` in the terminal (macOS with Xcode simulator)
   - **Mobile Device**: Scan the QR code displayed in the terminal with the Expo Go app.

---

## 📂 Project Architecture

```
Macra_Rider/
├── assets/                  # Icons, splash images, and visual brand assets
├── src/
│   ├── app/                 # Expo Router file-based screens
│   │   ├── _layout.jsx      # Root Stack navigator and AuthProvider setup
│   │   ├── index.jsx        # Stage 04 · Rider Dashboard & Active Shift
│   │   ├── splash.jsx       # Stage 01 · Welcome & Brand Entrance
│   │   ├── login.jsx        # Stage 02 · Phone Number Input
│   │   ├── otp.jsx          # Stage 03 · Verification Code
│   │   ├── orders.jsx       # Stage 05 · Order Pipeline & Tabs
│   │   ├── order-details.jsx# Stage 06 · Assignment Breakdown
│   │   ├── kitchen-pickup.jsx# Stage 07 & 08 · Kitchen Navigation & Pickup
│   │   ├── tracking.jsx     # Stage 09 · Turn-by-Turn Delivery Tracking
│   │   ├── chat.jsx         # Stage 10 · Customer & Dispatch Communication
│   │   ├── profile.jsx      # Stage 12 · Rider Details & Shift History
│   │   └── notifications.jsx# Notification Activity Center
│   ├── components/          # Reusable presentation & layout components
│   │   ├── DeliverySuccessView.jsx # Stage 11 · Delivery Celebration View
│   │   └── ui/              # Atom design components (Button, Card, Badge, Header, Icon, MapView, etc.)
│   ├── constants/           # Design foundations (Colors, Spacing, Radius, Typography, Shadows)
│   ├── context/             # Authentication & global application state
│   └── services/            # Mock datasets, Order state services, and Chat stores
├── app.json                 # Expo project configuration
└── package.json             # Dependencies and scripts
```

---

## 🛠️ Tech Stack & Libraries

- **Framework**: [Expo SDK 58](https://expo.dev/)
- **Core Library**: [React 19](https://react.dev/) / [React Native 0.88](https://reactnative.dev/)
- **Navigation**: [Expo Router v58](https://docs.expo.dev/router/introduction/)
- **Animation**: [React Native Reanimated](https://docs.swmansion.com/react-native-reanimated/) & React Native Animated
- **Vector Icons**: Custom cross-platform high-definition vector icons

---

## 📄 Repository & Remote

- **GitHub Repository**: [https://github.com/MACRA-IN/Macra_Rider_Module.git](https://github.com/MACRA-IN/Macra_Rider_Module.git)
- **Organization**: MACRA-IN

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
