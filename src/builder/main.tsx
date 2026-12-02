import { render } from 'preact';
import '../styles.css';
import './builder.css';
import { BuilderApp } from './BuilderApp';

render(<BuilderApp />, document.getElementById('app')!);
