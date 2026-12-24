// Notes and the year's map are one page with two sides.
import { segmented } from '../ui/kit.js';

export const notesTabs = (now) => segmented({ label: 'Notes or map', options: [['notes', 'Notes'], ['map', 'Map']], value: now, onChange: (v) => { if (v !== now) location.hash = v === 'map' ? '#/life/notes?view=map' : '#/life/notes'; } });
