"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { takeHandoff } from "@/lib/handoff";
import {
  decode,
  encode,
  fromDataUri,
  validateBase64,
} from "../base64.lib";
import type {
  Base64Variant,
  Charset,
  Direction,
  FileInfo,
  OutputTab,
  ValidationResult,
} from "../base64.types";
import { SYNC_MAX_CHARS } from "@/lib/perf/thresholds";
import { BASE64_SAMPLE, loadHistory, saveHistory, HISTORY_MAX_EXPORT as HISTORY_MAX, readUrlParams } from "./base64-state.utils";

export const DEBOUNCE_MS = 300;

export interface Base64ComputedResult {
  output: string;
  outputBytes: Uint8Array;
  imageMime: string | undefined;
  sizeDelta: number;
  outputChars: number;
  inputBytes: number;
  inputChars: number;
  roundTripOk: boolean;
  error: string | null;
}

export function useBase64State() {
  // Server + first client render use the defaults; the share-link params
  // and session history are applied in the mount effect below, so the
  // hydration pass matches the server HTML.
  const [input, setInput]                       = useState(BASE64_SAMPLE);
  const [direction, setDirection]               = useState<Direction>("encode");
  const [variant, setVariant]                   = useState<Base64Variant>("standard");
  const [charset, setCharset]                   = useState<Charset>("utf-8");
  const [activeTab, setActiveTab]               = useState<OutputTab>("text");
  const [fileInfo, setFileInfo]                 = useState<FileInfo | null>(null);
  const [history, setHistory]                   = useState<string[]>([]);
  const [manualValidation, setManualValidation] = useState<ValidationResult | null>(null);
  const [debouncedInput, setDebouncedInput]     = useState(BASE64_SAMPLE);
  const [isProcessing, setIsProcessing]         = useState(false);

  const hydrated   = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Apply share-link params + stored history, then strip the URL params.
  // Declared before the history-push effect so the stored list is queued
  // first and the push's updater builds on it.
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    const params = readUrlParams();
    /* eslint-disable react-hooks/set-state-in-effect -- one-shot hydration of client-only URL + storage state */
    setHistory(loadHistory());
    if (params.input !== BASE64_SAMPLE) {
      setInput(params.input);
      setDebouncedInput(params.input);
    }
    setDirection(params.direction);
    setVariant(params.variant);
    // Text handed over by the home page's "Paste anything" box: it was
    // detected as Base64, so it opens decoded.
    const handed = takeHandoff("base64");
    if (handed !== null) {
      setInput(handed);
      setDebouncedInput(handed);
      setDirection("decode");
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    if (window.location.search.length > 0) {
      window.history.replaceState({}, "", window.location.pathname + window.location.hash);
    }
  }, []);

  // Debounce input → debouncedInput
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedInput(input);
      setIsProcessing(false);
    }, DEBOUNCE_MS);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [input]);

  // Mark processing the moment the user types
  useEffect(() => {
    if (input !== debouncedInput && !isProcessing) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsProcessing(true);
    }
  }, [input, debouncedInput, isProcessing]);

  // What the output is computed from: small inputs straight away (no
  // debounce — shared size thresholds), large ones once typing pauses.
  const liveInput = input.length <= SYNC_MAX_CHARS ? input : debouncedInput;
  const processing = isProcessing && input.length > SYNC_MAX_CHARS;

  // Push input to history when debounced value settles
  useEffect(() => {
    if (!debouncedInput || debouncedInput.length < 2) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistory((prev) => {
      const next = [debouncedInput, ...prev.filter((h) => h !== debouncedInput)].slice(0, HISTORY_MAX);
      saveHistory(next);
      return next;
    });
  }, [debouncedInput]);

  // Auto-switch to decode + image tab when a data URI is detected
  useEffect(() => {
    if (!liveInput) return;
    const dataUri = fromDataUri(liveInput.trim());
    if (!dataUri) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDirection("decode");
    if (dataUri.mime.startsWith("image/")) {
       
      setActiveTab("image");
    }
  }, [liveInput]);

  // Compute encode/decode result
  const result = useMemo<Base64ComputedResult>(() => {
    if (direction === "encode") {
      const r = encode(liveInput, { variant, charset });
      return {
        output: r.output,
        outputBytes: r.bytes,
        imageMime: undefined,
        sizeDelta: r.sizeDelta,
        outputChars: r.outputChars,
        inputBytes: r.inputBytes,
        inputChars: liveInput.length,
        roundTripOk: r.roundTripOk,
        error: null,
      };
    }
    try {
      const r = decode(liveInput, { variant, charset, stripWhitespace: true, autoPad: true });
      return {
        output: r.output,
        outputBytes: r.outputBytes,
        imageMime: r.imageMime,
        sizeDelta: r.sizeDelta,
        outputChars: r.output.length,
        inputBytes: r.outputBytes_,
        inputChars: r.inputChars,
        roundTripOk: r.roundTripOk,
        error: null,
      };
    } catch (err) {
      return {
        output: "",
        outputBytes: new Uint8Array(),
        imageMime: undefined,
        sizeDelta: 0,
        outputChars: 0,
        inputBytes: 0,
        inputChars: liveInput.length,
        roundTripOk: false,
        error: err instanceof Error ? err.message : "Decode failed",
      };
    }
  }, [liveInput, direction, variant, charset]);

  const validation = useMemo<ValidationResult | null>(() => {
    if (manualValidation) return manualValidation;
    if (direction !== "decode") return null;
    if (fromDataUri(liveInput.trim())) return null;
    return validateBase64(liveInput, variant);
  }, [liveInput, direction, variant, manualValidation]);

  // Reset to Text tab when image is no longer available
  useEffect(() => {
    if (!result.imageMime && activeTab === "image") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveTab("text");
    }
  }, [result.imageMime, activeTab]);

  return {
    input, setInput,
    direction, setDirection,
    variant, setVariant,
    charset, setCharset,
    activeTab, setActiveTab,
    fileInfo, setFileInfo,
    history,
    manualValidation, setManualValidation,
    debouncedInput: liveInput,
    isProcessing: processing,
    result,
    validation,
  };
}

export type Base64State = ReturnType<typeof useBase64State>;
