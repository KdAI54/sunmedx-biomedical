import React, { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EhcModal } from './components/EhcModal';
import { ExternalVendorPortalView } from './components/ExternalVendorPortalView';
import { LandingAuthView } from './components/LandingAuthView';
import { Layout } from './components/Layout';
import { AssetMasterView } from './modules/AssetMasterView';
import { NewPurchaseView, ProcurementHubView, SupplyChainView } from './modules/CommerceViews';
import { ComplaintsView } from './modules/ComplaintsView';
import { NabComplianceView, RecordsVaultView } from './modules/ComplianceRecordsViews';
import { DashboardView } from './modules/DashboardView';
import { EquipmentSopView } from './modules/EquipmentSopView';
import {
  ApprovalsView,
  BudgetPlannerView,
  EscalationMatrixView,
  KpiGeneratorView,
} from './modules/FinanceGovernanceViews';
import {
  PredictiveMaintenanceView,
  ReportsAnalysisView,
  UtilityRoiView,
} from './modules/IntelligenceViews';
import {
  HelpDocsView,
  MasterDataHubView,
  SettingsRbacView,
  StaffTrainingLogView,
  TrainingCoursesView,
} from './modules/PeopleSupportSetupViews';
import { CalibrationTrackerView, PmTrackerView } from './modules/PmCalibrationViews';
import { SafetyMeasuresView } from './modules/SafetyMeasuresView';
import { ServiceHubView } from './modules/ServiceHubView';
import { CmmsProvider, useCmms } from './store/useCmmsStore';

const ModuleRouter: React.FC = () => {
  const { activeModule } = useCmms();

  switch (activeModule) {
    case 'dashboard':
      return <DashboardView />;
    case 'inventory':
      return <AssetMasterView />;
    case 'assets':
      return <ServiceHubView />;
    case 'complaints':
      return <ComplaintsView />;
    case 'pm':
      return <PmTrackerView />;
    case 'calibration':
      return <CalibrationTrackerView />;
    case 'safety':
      return <SafetyMeasuresView />;
    case 'procurement':
      return <ProcurementHubView />;
    case 'newpurchase':
      return <NewPurchaseView />;
    case 'supply':
      return <SupplyChainView />;
    case 'budgetplan':
      return <BudgetPlannerView />;
    case 'kpi':
      return <KpiGeneratorView />;
    case 'approvals':
      return <ApprovalsView />;
    case 'escalation':
      return <EscalationMatrixView />;
    case 'predictive':
      return <PredictiveMaintenanceView />;
    case 'roi':
      return <UtilityRoiView />;
    case 'reports':
      return <ReportsAnalysisView />;
    case 'records':
      return <RecordsVaultView />;
    case 'equipmentsop':
      return <EquipmentSopView />;
    case 'compliance':
      return <NabComplianceView />;
    case 'training':
      return <TrainingCoursesView />;
    case 'stafftraining':
      return <StaffTrainingLogView />;
    case 'help':
      return <HelpDocsView />;
    case 'master':
      return <MasterDataHubView />;
    case 'settings':
      return <SettingsRbacView />;
    default:
      return <DashboardView />;
  }
};

const AppShell: React.FC = () => {
  const { currentUser } = useCmms();
  const [vendorToken, setVendorToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('vendorToken');
  });

  if (vendorToken && !currentUser) {
    return (
      <ExternalVendorPortalView
        token={vendorToken}
        onExit={() => {
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('vendorToken');
            window.history.replaceState({}, '', url.toString());
          }
          setVendorToken(null);
        }}
      />
    );
  }

  if (!currentUser) {
    return <LandingAuthView onOpenVendorToken={(tok) => setVendorToken(tok)} />;
  }
  return (
    <>
      <Layout>
        <ModuleRouter />
      </Layout>
      <EhcModal />
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <CmmsProvider>
        <AppShell />
      </CmmsProvider>
    </ErrorBoundary>
  );
}
