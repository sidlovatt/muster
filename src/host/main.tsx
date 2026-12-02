import { render } from 'preact';
import '../styles.css';
import { HostApp } from './HostApp';
import { registerSW } from '../sw-register';

render(<HostApp />, document.getElementById('app')!);
registerSW();
