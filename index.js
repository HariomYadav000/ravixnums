// Polyfill ArrayBuffer.prototype.resizable for Node.js < 20 compatibility
if (!Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'resizable')) {
  Object.defineProperty(ArrayBuffer.prototype, 'resizable', {
    get: function () { return false; },
    enumerable: false,
    configurable: true
  });
}

// Polyfill ArrayBuffer.prototype.transfer for Node.js < 20 compatibility
if (!Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'transfer')) {
  Object.defineProperty(ArrayBuffer.prototype, 'transfer', {
    value: function () { return this.slice(0); },
    enumerable: false,
    configurable: true,
    writable: true
  });
}

// Boot the main server application
import('./server.js');
