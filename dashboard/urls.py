from django.urls import path
from . import views

urlpatterns = [
    # Pages
    path('', views.index, name='index'),
    path('reports/', views.reports, name='reports'),
    path('correlation/', views.correlation, name='correlation'),
    path('alerts/', views.alerts, name='alerts'),

    # API endpoints
    path('api/kpi/', views.api_kpi, name='api_kpi'),
    path('api/state-distribution/', views.api_state_distribution, name='api_state_distribution'),
    path('api/trend/', views.api_trend, name='api_trend'),
    path('api/grain-breakup/', views.api_grain_breakup, name='api_grain_breakup'),
    path('api/leakage/', views.api_leakage, name='api_leakage'),
    path('api/correlation/', views.api_correlation, name='api_correlation'),
    path('api/fci-stock/', views.api_fci_stock, name='api_fci_stock'),
    path('api/beneficiary/', views.api_beneficiary, name='api_beneficiary'),
    path('api/alerts/', views.api_alerts, name='api_alerts'),
    path('api/entitlement/', views.api_entitlement, name='api_entitlement'),
]
