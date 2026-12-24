import portrait from '../assets/creator-portrait.webp';

export const creator = {
  portrait,
  displayName: 'Cherish',
  initials: 'CS',
  handle: '@Cherish01-spec',
  roleEyebrow: 'CREATOR OF VENTO',
  roleTitle: 'FULL-STACK DEVELOPER',
  passBadge: 'OPEN SOURCE · MIT',
  location: 'Bhubaneswar, India · Odisha',
  bio: 'Building Vento as a production-grade, open-source MERN commerce platform with atomic stock reservations, dual-mode checkout, and live route tracking.',
  links: {
    github: 'https://github.com/Cherish01-spec',
    repo: 'https://github.com/Cherish01-spec/vento-ecommerce-platform',
    cloneCommand: 'git clone https://github.com/Cherish01-spec/vento-ecommerce-platform.git',
    linkedin: '', // TODO: add LinkedIn URL
    portfolio: 'https://cherishkumarsatpathy.me',
  },
  blueprintTitle: 'Platform Blueprint',
  blueprintFooter: 'End-to-End Commerce Engine',
  blueprintItems: [
    { value: 'MERN', label: 'Full-Stack' },
    { value: '3', label: 'RBAC Roles' },
    { value: 'MIT', label: 'Open License' },
  ],
  capabilities: ['Atomic Stock', 'Live Route Map', 'RBAC + OTP', '3D Viewer', 'Dual-Mode Pay', 'Zod Validation'],
};
