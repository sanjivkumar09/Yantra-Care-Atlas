const BrowserWorker = typeof Worker !== 'undefined' ? Worker : class {};
export default BrowserWorker;
