import { useEffect, useRef, useState } from "react";

import "./Confirm.css";

/* Dialog global: konfirmasi({...}) -> Promise<boolean>
   dan tanya({...}) -> Promise<string|null> untuk meminta catatan. */

let bukaDialog = null;

function buka(payload) {
  return new Promise((resolve) => {
    if (!bukaDialog) {
      resolve(payload.mode === "input" ? null : false);
      return;
    }

    bukaDialog({ ...payload, resolve });
  });
}

export function konfirmasi({
  title = "Konfirmasi",
  message = "",
  confirmLabel = "Ya",
  cancelLabel = "Tidak",
  danger = false
} = {}) {
  return buka({ mode: "confirm", title, message, confirmLabel, cancelLabel, danger });
}

export function tanya({
  title = "Masukkan Data",
  message = "",
  label = "",
  placeholder = "",
  confirmLabel = "Ya",
  cancelLabel = "Tidak",
  danger = false
} = {}) {
  return buka({
    mode: "input",
    title,
    message,
    label,
    placeholder,
    confirmLabel,
    cancelLabel,
    danger
  });
}

export function ConfirmHost() {
  const [dialog, setDialog] = useState(null);
  const [nilai, setNilai] = useState("");
  const tombolUtama = useRef(null);

  useEffect(() => {
    bukaDialog = (payload) => {
      setNilai("");
      setDialog(payload);
    };

    return () => {
      bukaDialog = null;
    };
  }, []);

  useEffect(() => {
    if (!dialog) return undefined;

    if (dialog.mode === "input") {
      tombolUtama.current?.focus();
    } else {
      tombolUtama.current?.focus();
    }

    const tekanTombol = (event) => {
      if (event.key === "Escape") {
        dialog.resolve(dialog.mode === "input" ? null : false);
        setDialog(null);
      }
    };

    window.addEventListener("keydown", tekanTombol);

    return () => {
      window.removeEventListener("keydown", tekanTombol);
    };
  }, [dialog]);

  if (!dialog) return null;

  const tutup = (hasil) => {
    dialog.resolve(hasil);
    setDialog(null);
  };

  const kirim = (event) => {
    event.preventDefault();

    if (dialog.mode === "input") {
      tutup(nilai);
    } else {
      tutup(true);
    }
  };

  return (
    <div
      className="confirm-overlay"
      onMouseDown={() => tutup(dialog.mode === "input" ? null : false)}
    >
      <section
        className="confirm-box"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <form onSubmit={kirim}>
          <h2 id="confirm-title">{dialog.title}</h2>
          {dialog.message && <p>{dialog.message}</p>}

          {dialog.mode === "input" && (
            <label className="confirm-input">
              {dialog.label && <span>{dialog.label}</span>}
              <textarea
                ref={tombolUtama}
                rows={3}
                value={nilai}
                placeholder={dialog.placeholder}
                onChange={(event) => setNilai(event.target.value)}
              />
            </label>
          )}

          <div className="confirm-actions">
            <button
              type="button"
              ref={dialog.mode === "input" ? undefined : tombolUtama}
              className="confirm-cancel"
              onClick={() => tutup(dialog.mode === "input" ? null : false)}
            >
              {dialog.cancelLabel}
            </button>
            <button
              type="submit"
              className={`confirm-ok${dialog.danger ? " danger" : ""}`}
            >
              {dialog.confirmLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
