/* global d3 */
import demo from './demo.js';
import scrolly from './scrolly.js';

function resize() { }

function init() {
	scrolly.init();
	demo.init();
}

export default { init, resize };
