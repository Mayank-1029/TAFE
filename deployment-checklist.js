#!/usr/bin/env node

/**
 * TAFE Deployment Pre-Flight Checklist
 * Automated verification script to ensure all components are ready
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('\n╔════════════════════════════════════════════════════════════════╗');
console.log('║     TAFE PRE-FLIGHT DEPLOYMENT CHECKLIST                      ║');
console.log('║     Automated verification of deployment readiness            ║');
console.log('╚════════════════════════════════════════════════════════════════╝\n');

let passCount = 0;
let warnCount = 0;
let failCount = 0;

function check(name, condition, message = '') {
  if (condition) {
    console.log(`✅ ${name}`);
    if (message) console.log(`   ${message}`);
    passCount++;
  } else {
    console.log(`❌ ${name}`);
    if (message) console.log(`   ${message}`);
    failCount++;
  }
}

function warn(name, message = '') {
  console.log(`⚠️  ${name}`);
  if (message) console.log(`   ${message}`);
  warnCount++;
}

console.log('📋 ENVIRONMENT CHECKS\n');

// Node.js version
try {
  const nodeVersion = execSync('node --version', { encoding: 'utf8' }).trim();
  check('Node.js installed', true, nodeVersion);
} catch {
  check('Node.js installed', false, 'Install from https://nodejs.org/');
}

// npm version
try {
  const npmVersion = execSync('npm --version', { encoding: 'utf8' }).trim();
  check('npm installed', true, npmVersion);
} catch {
  check('npm installed', false, 'Install Node.js to get npm');
}

// Docker
try {
  execSync('docker --version', { stdio: 'pipe' });
  check('Docker installed', true, 'Docker Desktop ready');
} catch {
  warn('Docker installed', 'Optional - needed only for docker-compose deployment');
}

// PostgreSQL
try {
  execSync('psql --version', { stdio: 'pipe' });
  check('PostgreSQL installed', true, 'Local database available');
} catch {
  warn('PostgreSQL installed', 'Optional - use Docker container for testing');
}

console.log('\n📁 FILE STRUCTURE CHECKS\n');

// Backend files
const backendDir = 'C:\\TAFE\\backend';
const backendExists = fs.existsSync(backendDir);
check('Backend directory', backendExists, backendDir);

const backendPackage = fs.existsSync(path.join(backendDir, 'package.json'));
check('Backend package.json', backendPackage, 'npm dependencies available');

// Frontend files
const frontendDir = 'C:\\TAFE\\frontend';
const frontendExists = fs.existsSync(frontendDir);
check('Frontend directory', frontendExists, frontendDir);

const frontendPackage = fs.existsSync(path.join(frontendDir, 'package.json'));
check('Frontend package.json', frontendPackage, 'npm dependencies available');

console.log('\n🔐 DEPLOYMENT ARTIFACTS CHECKS\n');

const deploymentFiles = [
  'docker-compose.yml',
  'backend-Dockerfile',
  'frontend-Dockerfile',
  'deploy-setup-windows.bat',
  'deploy-setup-unix.sh',
  'DEPLOYMENT_GUIDE_COMPLETE.txt'
];

const templatesDir = 'C:\\Users\\Mayank Sharma\\OneDrive\\Documents\\Custom Office Templates';

deploymentFiles.forEach(file => {
  const exists = fs.existsSync(path.join(templatesDir, file));
  check(`Deployment file: ${file}`, exists, exists ? 'Ready' : 'Missing');
});

console.log('\n📊 PROJECT STATISTICS\n');

// Count generated files
try {
  const files = fs.readdirSync(templatesDir)
    .filter(f => f.startsWith('TAFE-') && (f.endsWith('.ts') || f.endsWith('.tsx')));
  console.log(`✅ Generated files: ${files.length}+ source files`);
  passCount++;
} catch {
  warn('Could not count source files');
}

// Count documentation
try {
  const docs = fs.readdirSync(templatesDir)
    .filter(f => f.includes('COMPLETE') || f.includes('GUIDE') || f.includes('READY'));
  console.log(`✅ Documentation files: ${docs.length} files`);
  passCount++;
} catch {
  warn('Could not count documentation files');
}

console.log('\n🚀 DEPLOYMENT OPTIONS AVAILABLE\n');

const options = [
  { name: 'Docker Compose', file: 'docker-compose.yml', time: '5 min' },
  { name: 'Heroku', file: 'Procfile', time: '10 min' },
  { name: 'Local Development', file: 'package.json', time: '5 min' },
  { name: 'AWS EC2', file: 'backend-Dockerfile', time: '30 min' }
];

options.forEach(opt => {
  console.log(`  • ${opt.name}: ${opt.time}`);
});

console.log('\n🔧 CONFIGURATION CHECKS\n');

// Check .env files
const backendEnv = fs.existsSync(path.join(backendDir, '.env'));
backendEnv ? 
  console.log('✅ Backend .env found') :
  console.log('⚠️  Backend .env not found - copy .env.example to .env');

const frontendEnv = fs.existsSync(path.join(frontendDir, '.env'));
frontendEnv ?
  console.log('✅ Frontend .env found') :
  console.log('⚠️  Frontend .env not found - copy .env.example to .env');

console.log('\n═════════════════════════════════════════════════════════════════\n');

// Summary
const total = passCount + warnCount + failCount;
const percentage = Math.round((passCount / total) * 100);

console.log(`CHECKLIST SUMMARY:`);
console.log(`  ✅ Passed:  ${passCount}/${total}`);
if (warnCount > 0) console.log(`  ⚠️  Warnings: ${warnCount}`);
if (failCount > 0) console.log(`  ❌ Failed:  ${failCount}`);
console.log(`  📊 Ready:   ${percentage}%`);

console.log('\n═════════════════════════════════════════════════════════════════\n');

if (failCount === 0) {
  console.log('✅ ALL CHECKS PASSED - READY TO DEPLOY!\n');
  console.log('Next steps:');
  console.log('  1. Configure .env files');
  console.log('  2. Choose deployment option');
  console.log('  3. Run deployment script\n');
  console.log('Recommended first deployment:');
  console.log('  $ docker-compose up -d\n');
  process.exit(0);
} else {
  console.log(`⚠️  ${failCount} issue(s) detected - review above\n`);
  console.log('To proceed:');
  console.log('  1. Install missing tools');
  console.log('  2. Re-run this checklist');
  console.log('  3. Contact support if issues persist\n');
  process.exit(1);
}
