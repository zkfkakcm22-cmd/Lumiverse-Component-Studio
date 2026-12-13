import * as React from 'react';
import { createRoot } from 'react-dom/client';
import * as ReactDOM from 'react-dom';
import * as Icons from 'lucide-react';
// This entire bundle executes only inside the host-created opaque-origin iframe.
Object.assign(window, { ComponentStudioRuntime:{ React, createRoot, ReactDOM, Icons } });
