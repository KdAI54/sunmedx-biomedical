import React, { useState } from 'react';
import {
  ComingSoonFeature,
  ComingSoonFlashModal,
  ComingSoonModuleView,
} from './components/ComingSoonFlashModal';
import { EhcModal } from './components/EhcModal';
import { LandingAuthView } from './components/LandingAuthView';
import { Layout } from './components/Layout';
import { AssetMasterView } from './modules/AssetMasterView';
import { NewPurchaseView, ProcurementHubView, SupplyChainView } from './modules/CommerceViews';
import { ComplaintsView } from './modules/ComplaintsView';
import { NabComplianceView, RecordsVaultView } from './modules/ComplianceRecordsViews';
import { DashboardView } from './modules/DashboardView';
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
  ServiceAssistantView,
  SettingsRbacView,
  StaffTrainingLogView,
  TrainingCoursesView,
} from './modules/PeopleSupportSetupViews';
import { CalibrationTrackerView, PmTrackerView } from './modules/PmCalibrationViews';
import { SafetyMeasuresView } from './modules/SafetyMeasuresView';
import { ServiceHubView } from './modules/ServiceHubView';
import { CmmsProvider, useCmms } from './store/useCmmsStore';

const ModuleRouter: React.FC<{
  onTriggerComingSoon: (feature: ComingSoonFeature) => void;
}> = ({ onTriggerComingSoon }) => {
  const { activeModule } = useCmms();

  switch (activeModule) {
    case 'dashboard':
      return <DashboardView onTriggerComingSoon={onTriggerComingSoon} />;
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
    case 'agentlog':
      return <ComingSoonModuleView feature="agentlog" onTriggerFlash={onTriggerComingSoon} />;
    case 'roi':
      return <UtilityRoiView />;
    case 'reports':
      return <ReportsAnalysisView />;
    case 'records':
      return <RecordsVaultView />;
    case 'equipmentsop':
      return <ComingSoonModuleView feature="equipmentsop" onTriggerFlash={onTriggerComingSoon} />;
    case 'compliance':
      return <NabComplianceView />;
    case 'training':
      return <TrainingCoursesView />;
    case 'stafftraining':
      return <StaffTrainingLogView />;
    case 'servicebot':
      return <ServiceAssistantView />;
    case 'help':
      return <HelpDocsView />;
    case 'master':
      return <MasterDataHubView />;
    case 'settings':
      return <SettingsRbacView />;
    default:
      return <DashboardView onTriggerComingSoon={onTriggerComingSoon} />;
  }
};

const AppShell: React.FC = () => {
  const { currentUser } = useCmms();
  const [comingSoonFeature, setComingSoonFeature] = useState<ComingSoonFeature | null>(null);

  if (!currentUser) {
    return <LandingAuthView />;
  }
  return (
    <>
      <Layout onTriggerComingSoon={(f) => setComingSoonFeature(f)}>
        <ModuleRouter onTriggerComingSoon={(f) => setComingSoonFeature(f)} />
      </Layout>
      <EhcModal />
      <ComingSoonFlashModal
        feature={comingSoonFeature}
        onClose={() => setComingSoonFeature(null)}
      />
    </>
  );
};

export default function App() {
  return (
    <CmmsProvider>
      <AppShell />
    </CmmsProvider>
  );
}
