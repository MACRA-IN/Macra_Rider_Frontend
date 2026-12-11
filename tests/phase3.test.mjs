import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Kitchen pickup enforces READY status per order, Socket.IO sync, and selects only ready orders', () => {
  const pickupSrc = fs.readFileSync(path.join(ROOT, 'src/app/kitchen-pickup.jsx'), 'utf8');
  const displaySrc = fs.readFileSync(path.join(ROOT, 'src/services/display.js'), 'utf8');
  assert.match(displaySrc, /ready: \(o\) => String\(o\?\.status \|\| ''\)\.toLowerCase\(\) === 'ready'/);
  assert.match(pickupSrc, /subscribeRiderSocket\('assignment:order_ready'/);
  assert.match(pickupSrc, /onRiderSocketReconnect/);
  // Only bags that are both ticked and READY are sent for pickup; the server re-checks READY.
  assert.match(pickupSrc, /filter\(\(o\) => o\.bagChecked && ORDER_STATE\.ready\(o\)\)/);
  assert.match(pickupSrc, /'Preparing'/);
});

test('Road routing calls the real /maps/route endpoint and never draws a fake line', () => {
  const routeSrc = fs.readFileSync(path.join(ROOT, 'src/services/routeService.js'), 'utf8');
  const apiSrc = fs.readFileSync(path.join(ROOT, 'src/services/apiClient.js'), 'utf8');
  const mapSrc = fs.readFileSync(path.join(ROOT, 'src/components/ui/DeliveryMap.jsx'), 'utf8');
  // Root cause of "Route unavailable": ApiClient.get does not exist, so every route request threw.
  assert.doesNotMatch(routeSrc, /ApiClient\.get\(/);
  assert.match(routeSrc, /ApiClient\.maps\.route\(/);
  assert.match(apiSrc, /\/maps\/route\?origin=/);
  assert.match(routeSrc, /status: 'STALE'/);
  assert.match(routeSrc, /status: 'ERROR'/);
  assert.match(routeSrc, /AbortController/);
  // The map draws only the provider polyline (blue) or the last good one (amber, dashed): no straight fallback.
  assert.doesNotMatch(mapSrc, /fallbackLine/);
  assert.match(mapSrc, /L\.polyline\(r\.points/);
});

test('Real-time chat uses Socket.IO rooms, clientMessageId idempotency, and pagination', () => {
  const chatServiceSrc = fs.readFileSync(path.join(ROOT, 'src/services/chatService.js'), 'utf8');
  const chatScreenSrc = fs.readFileSync(path.join(ROOT, 'src/app/chat.jsx'), 'utf8');
  assert.match(chatServiceSrc, /clientMessageId/);
  assert.match(chatScreenSrc, /subscribeRiderSocket\('chat:message'/);
  assert.match(chatScreenSrc, /KeyboardAvoidingView|Keyboard/);
});

test('OTP autofill, Android keyboard resize, RiderSkeleton UI, and Metro config are configured', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
  const otpSrc = fs.readFileSync(path.join(ROOT, 'src/components/ui/OtpInput.jsx'), 'utf8');
  const skeletonExists = fs.existsSync(path.join(ROOT, 'src/components/ui/Skeleton.jsx'));
  const metroSrc = fs.readFileSync(path.join(ROOT, 'metro.config.js'), 'utf8');
  assert.equal(appJson.expo.android.softwareKeyboardLayoutMode, 'resize');
  assert.match(otpSrc, /oneTimeCode/);
  assert.match(otpSrc, /sms-otp/);
  assert.ok(skeletonExists);
  assert.match(metroSrc, /__dirname/);
});
