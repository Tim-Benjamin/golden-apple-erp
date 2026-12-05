import { useAuth } from '../../context/AuthContext';

export default function RequireRole({ roles, children }) {
  const { role } = useAuth();

  if (!roles.includes(role)) {
    return (
      <div className="account-card" style={{ maxWidth: '480px' }}>
        <h3 className="hk-section-title">Access Restricted</h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
          This page is only available to specific roles. If you believe you should have access,
          contact your administrator.
        </p>
      </div>
    );
  }

  return children;
}