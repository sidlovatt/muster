import { render } from 'preact';
import '../styles.css';
import { HostApp } from './HostApp';
import { Remote } from './Remote';
import { registerSW } from '../sw-register';

const presenter = new URLSearchParams(location.search).get('presenter');
if (presenter) {
  document.body.classList.remove('host');
  render(<Remote param={presenter} />, document.getElementById('app')!);
} else {
  render(<HostApp />, document.getElementById('app')!);
}
registerSW();
