import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2, UserPlus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Dialog,
  Input,
  Select,
  type DataTableColumnDef,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import { formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useUiStore } from '@/stores/uiStore';
import type { StaffMember, UserStatus } from '@/types/api';
import { createStaffApi, deleteStaffApi, fetchStaffApi, updateStaffApi } from '../api/merchantApi';
import {
  createStaffSchema,
  updateStaffSchema,
  type CreateStaffFormValues,
  type UpdateStaffFormValues,
} from '../schemas/merchantSchemas';

export function MerchantStaffPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [deletingStaff, setDeletingStaff] = useState<StaffMember | null>(null);

  const {
    data: staff = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.merchant.staff,
    queryFn: fetchStaffApi,
  });

  const createForm = useForm<CreateStaffFormValues>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: { name: '', email: '', phone: '', password: '' },
  });

  const editForm = useForm<UpdateStaffFormValues>({
    resolver: zodResolver(updateStaffSchema),
    defaultValues: { name: '', phone: '', status: 'active' },
  });

  const createMutation = useMutation({
    mutationFn: createStaffApi,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.staff });
      createForm.reset();
      setCreateOpen(false);
      pushToast({ tone: 'success', title: 'تمت إضافة الموظف بنجاح' });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر إضافة الموظف';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: number; values: UpdateStaffFormValues }) =>
      updateStaffApi(id, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.staff });
      setEditingStaff(null);
      pushToast({ tone: 'success', title: 'تم تحديث بيانات الموظف' });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر تحديث بيانات الموظف';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteStaffApi(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.staff });
      setDeletingStaff(null);
      pushToast({ tone: 'success', title: 'تم حذف الموظف' });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر حذف الموظف';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const openEditDialog = (member: StaffMember) => {
    setEditingStaff(member);
    editForm.reset({
      name: member.name,
      phone: member.phone ?? '',
      status: member.status,
    });
  };

  const columns: DataTableColumnDef<StaffMember>[] = [
    {
      accessorKey: 'name',
      header: 'الموظف',
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-ice-surface text-primary flex items-center justify-center font-headline text-title-sm shrink-0">
            {row.original.name.charAt(0)}
          </div>
          <span className="font-title text-title-sm text-on-surface">{row.original.name}</span>
        </div>
      ),
    },
    {
      accessorKey: 'email',
      header: 'البريد الإلكتروني',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface-muted" dir="ltr">
          {row.original.email}
        </span>
      ),
    },
    {
      accessorKey: 'phone',
      header: 'رقم الهاتف',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface-muted tabular-nums" dir="ltr">
          {row.original.phone || '—'}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'الحالة',
      cell: ({ row }) => (
        <Badge variant={row.original.status === 'active' ? 'success' : 'danger'}>
          {row.original.status === 'active' ? t('common.active') : t('common.suspended')}
        </Badge>
      ),
    },
    {
      accessorKey: 'created_at',
      header: 'تاريخ الإضافة',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface-subtle">
          {formatDateTime(row.original.created_at)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'إجراءات',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="icon"
            aria-label={`تعديل ${row.original.name}`}
            onClick={() => openEditDialog(row.original)}
          >
            <Pencil className="w-4 h-4 text-primary" />
          </Button>
          <Button
            type="button"
            variant="icon"
            aria-label={`حذف ${row.original.name}`}
            onClick={() => setDeletingStaff(row.original)}
          >
            <Trash2 className="w-4 h-4 text-error" />
          </Button>
        </div>
      ),
    },
  ];

  const editStatusValue = editForm.watch('status');

  return (
    <AppShell
      title={t('merchant.staff.pageTitle')}
      subtitle={t('merchant.staff.pageSubtitle')}
      headerActions={
        <Button
          type="button"
          onClick={() => {
            createForm.reset();
            setCreateOpen(true);
          }}
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          <span>{t('merchant.staff.addAction')}</span>
        </Button>
      }
    >
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-outline-subtle flex items-center justify-between">
          <h2 className="font-headline text-title-lg text-on-surface tabular-nums">
            أعضاء فريق العمل ({formatNumber(staff.length)})
          </h2>
        </div>

        <DataTable
          data={staff}
          columns={columns}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          emptyTitle="لا يوجد موظفون مضافون"
          emptySubtitle="أضف موظفي المتجر لمساعدتك في إدارة المنتجات والطلبات والعملاء."
          emptyAction={
            <Button onClick={() => setCreateOpen(true)}>
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>{t('merchant.staff.addAction')}</span>
            </Button>
          }
        />
      </Card>

      {/* Create Staff Dialog */}
      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="إضافة موظف جديد"
        description="يحصل الموظف على صلاحية إدارة المنتجات والأقسام والطلبات والعملاء فقط."
      >
        <form
          onSubmit={createForm.handleSubmit((values) => createMutation.mutate(values))}
          className="flex flex-col gap-4"
          noValidate
        >
          <Input
            label="الاسم الكامل"
            placeholder="مثال: أحمد علي"
            error={createForm.formState.errors.name?.message}
            {...createForm.register('name')}
          />
          <Input
            label="البريد الإلكتروني"
            type="email"
            dir="ltr"
            className="text-start"
            placeholder="staff@yourstore.com"
            error={createForm.formState.errors.email?.message}
            {...createForm.register('email')}
          />
          <Input
            label="رقم الهاتف (اختياري)"
            type="tel"
            dir="ltr"
            className="text-start tabular-nums"
            placeholder="+20 100 000 0000"
            error={createForm.formState.errors.phone?.message}
            {...createForm.register('phone')}
          />
          <Input
            label="كلمة المرور"
            type="password"
            dir="ltr"
            className="text-start"
            placeholder="8 أحرف على الأقل"
            error={createForm.formState.errors.password?.message}
            {...createForm.register('password')}
          />
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" isLoading={createMutation.isPending}>
              إضافة الموظف
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Edit Staff Dialog */}
      <Dialog
        open={Boolean(editingStaff)}
        onOpenChange={(open) => {
          if (!open) setEditingStaff(null);
        }}
        title={editingStaff ? `تعديل الموظف: ${editingStaff.name}` : 'تعديل الموظف'}
      >
        <form
          onSubmit={editForm.handleSubmit((values) => {
            if (editingStaff) {
              updateMutation.mutate({ id: editingStaff.id, values });
            }
          })}
          className="flex flex-col gap-4"
          noValidate
        >
          <Input
            label="الاسم الكامل"
            error={editForm.formState.errors.name?.message}
            {...editForm.register('name')}
          />
          <Input
            label="رقم الهاتف"
            type="tel"
            dir="ltr"
            className="text-start tabular-nums"
            error={editForm.formState.errors.phone?.message}
            {...editForm.register('phone')}
          />
          <Select
            label="حالة الحساب"
            value={editStatusValue}
            onValueChange={(val) =>
              editForm.setValue('status', val as UserStatus, { shouldDirty: true })
            }
            options={[
              { value: 'active', label: t('common.active') },
              { value: 'suspended', label: t('common.suspended') },
            ]}
          />
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditingStaff(null)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" isLoading={updateMutation.isPending}>
              {t('common.saveChanges')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Staff Confirm */}
      <ConfirmDialog
        open={Boolean(deletingStaff)}
        onOpenChange={(open) => {
          if (!open) setDeletingStaff(null);
        }}
        title="حذف حساب الموظف"
        description={
          deletingStaff
            ? `هل أنت متأكد من حذف حساب "${deletingStaff.name}"؟`
            : 'هل أنت متأكد من الحذف؟'
        }
        confirmLabel={t('common.delete')}
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deletingStaff) deleteMutation.mutate(deletingStaff.id);
        }}
      />
    </AppShell>
  );
}
