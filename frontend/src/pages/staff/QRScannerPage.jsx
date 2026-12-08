import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { AlertCircle, Camera, CameraOff, CheckCircle2, QrCode, ShieldCheck } from 'lucide-react';
import { verificationAPI } from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function QRScannerPage() {
  const { showToast } = useToast();
  const [tokenInput, setTokenInput] = useState('');
  const [expectedMeal, setExpectedMeal] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const scannerRef = useRef(null);

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        await scannerRef.current.clear();
      } catch {
        // ignore cleanup error
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const verifyToken = async (tokenValue) => {
    const clean = tokenValue.trim();
    if (!clean) return;
    setScanning(true);
    setLookupResult(null);
    try {
      const { data } = await verificationAPI.scan({
        qr_token: clean,
        expected_meal_type: expectedMeal || null,
      });
      setLookupResult(data);
      if (data.valid) {
        showToast('Valid meal pass verified!', 'success');
      } else {
        showToast(data.message, 'error');
      }
    } catch (err) {
      showToast(err.response?.data?.detail || 'QR verification failed', 'error');
    } finally {
      setScanning(false);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    try {
      const html5QrCode = new Html5Qrcode('qr-reader-region');
      scannerRef.current = html5QrCode;
      await html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (decodedText) => {
          setTokenInput(decodedText);
          await stopCamera();
          verifyToken(decodedText);
        },
        () => {}
      );
      setCameraActive(true);
    } catch (err) {
      setCameraError('Camera unavailable or permission denied. You can paste/scan a QR token below.');
      setCameraActive(false);
    }
  };

  const handleConfirmCollection = async () => {
    if (!lookupResult?.booking?.id) return;
    setConfirming(true);
    try {
      const { data } = await verificationAPI.confirm(lookupResult.booking.id, {
        verification_method: 'QR_SCAN',
        expected_meal_type: expectedMeal || null,
      });
      setLookupResult(data);
      setTokenInput('');
      showToast(data.message, 'success');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Collection confirmation failed', 'error');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">QR Meal Verification Scanner</h1>
        <p className="text-sm text-slate-500">
          Scan a student&apos;s meal QR code via device camera or handheld barcode/QR scanner input.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Scanner Panel */}
        <div className="card-surface p-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1.5">
              Optional Session Filter
            </label>
            <select
              value={expectedMeal}
              onChange={(e) => setExpectedMeal(e.target.value)}
              className="input-field"
            >
              <option value="">Auto-accept booking meal type</option>
              <option value="BREAKFAST">Breakfast Only</option>
              <option value="LUNCH">Lunch Only</option>
              <option value="SNACKS">Evening Snacks Only</option>
              <option value="DINNER">Dinner Only</option>
            </select>
          </div>

          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center">
            <div id="qr-reader-region" className="mx-auto max-w-xs overflow-hidden rounded-xl" />
            {!cameraActive && (
              <div className="py-8">
                <QrCode className="h-12 w-12 mx-auto text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-700">Camera Scanner Ready</p>
                <p className="text-xs text-slate-500">Works on mobile tablets and desktop webcams</p>
              </div>
            )}
            {cameraError && <p className="mt-2 text-xs text-rose-600">{cameraError}</p>}
            <div className="mt-3 flex justify-center gap-3">
              {!cameraActive ? (
                <button type="button" onClick={startCamera} className="btn-primary">
                  <Camera className="h-4 w-4" />
                  Start Camera Scan
                </button>
              ) : (
                <button type="button" onClick={stopCamera} className="btn-secondary">
                  <CameraOff className="h-4 w-4" />
                  Stop Camera
                </button>
              )}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              verifyToken(tokenInput);
            }}
            className="space-y-3"
          >
            <label className="block text-xs font-semibold uppercase text-slate-500">
              Hardware Scanner / Token Input
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste or scan CMQR.xxx token..."
                className="input-field font-mono text-xs"
              />
              <button type="submit" disabled={scanning || !tokenInput.trim()} className="btn-navy shrink-0">
                {scanning ? 'Checking...' : 'Verify'}
              </button>
            </div>
          </form>
        </div>

        {/* Result Panel */}
        <div className="card-surface p-6 flex flex-col justify-between">
          {!lookupResult ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
              <ShieldCheck className="h-12 w-12 text-slate-300" />
              <h2 className="mt-3 text-base font-bold text-slate-900">Awaiting Scan</h2>
              <p className="mt-1 text-sm text-slate-500 max-w-xs">
                Scan a QR pass to inspect student details, meal session, and authorize food collection.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div
                className={`rounded-2xl border p-4 flex items-start gap-3 ${
                  lookupResult.valid
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {lookupResult.valid ? (
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-700" />
                ) : (
                  <AlertCircle className="h-6 w-6 shrink-0 text-rose-600" />
                )}
                <div>
                  <p className="text-sm font-bold">
                    {lookupResult.valid ? 'Verification Passed' : 'Verification Rejected'}
                  </p>
                  <p className="text-sm mt-0.5">{lookupResult.message}</p>
                </div>
              </div>

              {lookupResult.booking && (
                <div className="rounded-2xl bg-slate-50 p-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-900">
                      {lookupResult.booking.booking_reference}
                    </span>
                    <StatusBadge status={lookupResult.booking.status} />
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                    <div>
                      <p className="text-xs text-slate-500">Student Name</p>
                      <p className="font-semibold text-slate-900">
                        {lookupResult.booking.student?.full_name}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Student ID</p>
                      <p className="font-semibold text-slate-900">
                        {lookupResult.booking.student?.student_id}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Hostel &amp; Room</p>
                      <p className="font-semibold text-slate-900">
                        {lookupResult.booking.student?.hostel_block} • Room{' '}
                        {lookupResult.booking.student?.room_number}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Meal</p>
                      <p className="font-semibold text-slate-900">
                        {lookupResult.booking.meal_type} ({lookupResult.booking.booking_date})
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs text-slate-500">Menu Item</p>
                      <p className="font-semibold text-slate-900">
                        {lookupResult.booking.menu?.food_name}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {lookupResult.can_collect && (
                <button
                  type="button"
                  onClick={handleConfirmCollection}
                  disabled={confirming}
                  className="btn-primary w-full py-3.5 text-base"
                >
                  <CheckCircle2 className="h-5 w-5" />
                  {confirming ? 'Confirming...' : 'Confirm Food Collection'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
