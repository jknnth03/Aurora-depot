import { useEffect, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import Switch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import RemoveRedEyeIcon from "@mui/icons-material/RemoveRedEye";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import CheckIcon from "@mui/icons-material/Check";

import {
  useCreateGuidelineMutation,
  useUpdateGuidelineMutation,
} from "../../features/api/guidelines/guidelinesApi";
import { useGetChecklistsQuery } from "../../features/api/qa-checklist/qaChecklistApi";
import GuidelineFileDialog from "./GuidelineFileDialog";
import AppModal from "../../reusable-components/app-modal/AppModal";
import "./GuidelinesModal.scss";
import UniversalButton, {
  ConfirmButton,
} from "../../reusable-components/universal-buttons/UniversalButtons";

const schema = yup.object({
  title: yup.string().required("Title is required").trim(),
  is_in_use: yup.boolean(),
  applies_to_all: yup.boolean(),
  checklist_ids: yup.array().when("applies_to_all", {
    is: false,
    then: (s) => s.min(1, "Select at least one checklist"),
    otherwise: (s) => s.notRequired(),
  }),
});

const ViewField = ({ label, value }) => (
  <div className="app-modal__field">
    <div className="app-modal__input-wrap app-modal__input-wrap--disabled">
      <label className="app-modal__label">{label}</label>
      <input type="text" value={value ?? "—"} disabled readOnly />
    </div>
  </div>
);

const ViewFieldWrap = ({ label, value }) => (
  <div className="app-modal__field">
    <div className="app-modal__input-wrap app-modal__input-wrap--disabled gm__input-wrap--wrap">
      <label className="app-modal__label">{label}</label>
      <div className="gm__view-text">{value ?? "—"}</div>
    </div>
  </div>
);

const ChecklistMultiSelect = ({
  options = [],
  value = [],
  onChange,
  error,
  isLoading,
}) => {
  const toggle = (id) => {
    const next = value.includes(id)
      ? value.filter((v) => v !== id)
      : [...value, id];
    onChange(next);
  };

  const allSelected =
    options.length > 0 && options.every((o) => value.includes(o.id));

  const handleSelectAll = (e) => {
    e.stopPropagation();
    if (allSelected) {
      onChange([]);
    } else {
      onChange(options.map((o) => o.id));
    }
  };

  return (
    <div className="app-modal__field">
      <div
        className={`gm__multiselect${error ? " gm__multiselect--error" : ""}`}>
        <label className="app-modal__label">
          Checklists <span className="app-modal__required">*</span>
        </label>
        {options.length > 0 && (
          <div className="gm__multiselect-toolbar">
            <button
              type="button"
              className="gm__select-all-btn"
              onClick={handleSelectAll}>
              {allSelected ? "Deselect All" : "Select All"}
            </button>
            <span className="gm__selected-count">
              {value.length}/{options.length} selected
            </span>
          </div>
        )}
        <div className="gm__multiselect-body">
          {isLoading ? (
            <p className="gm__multiselect-empty">Loading checklists...</p>
          ) : options.length === 0 ? (
            <p className="gm__multiselect-empty">No checklists available.</p>
          ) : (
            options.map((opt) => {
              const selected = value.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`gm__option${selected ? " gm__option--selected" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggle(opt.id);
                  }}>
                  <span className="gm__option-check">
                    {selected && <CheckIcon />}
                  </span>
                  <span className="gm__option-label">{opt.name}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
      {error && (
        <p className="app-modal__error">
          <ReportProblemIcon />
          {error}
        </p>
      )}
    </div>
  );
};

const GuidelinesModal = ({ open, onClose, selectedRow = null }) => {
  const [mode, setMode] = useState("add");
  const [fileError, setFileError] = useState("");
  const [fileDialogOpen, setFileDialogOpen] = useState(false);

  const rowData = selectedRow;
  const selectedId = selectedRow?.id ?? null;

  const { data: checklistsData, isFetching: isChecklistsLoading } =
    useGetChecklistsQuery({ per_page: 100 }, { skip: !open });

  const checklistOptions = Array.isArray(checklistsData?.data?.data)
    ? checklistsData.data.data
    : Array.isArray(checklistsData?.data)
      ? checklistsData.data
      : [];

  const [createGuideline, { isLoading: isCreating }] =
    useCreateGuidelineMutation();
  const [updateGuideline, { isLoading: isUpdating }] =
    useUpdateGuidelineMutation();
  const isLoading = isCreating || isUpdating;

  const {
    handleSubmit,
    reset,
    control,
    watch,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      title: "",
      is_in_use: true,
      applies_to_all: false,
      checklist_ids: [],
    },
  });

  const appliesToAll = watch("applies_to_all");

  useEffect(() => {
    if (open) {
      setMode(selectedRow ? "view" : "add");
      setFileError("");
      setFileDialogOpen(false);
      if (selectedRow) {
        reset({
          title: selectedRow.title ?? "",
          is_in_use: !!selectedRow.is_in_use,
          applies_to_all: !!selectedRow.applies_to_all,
          checklist_ids: selectedRow.checklists?.map((c) => c.id) ?? [],
        });
      } else {
        reset({
          title: "",
          is_in_use: true,
          applies_to_all: false,
          checklist_ids: [],
        });
      }
    }
  }, [open, selectedRow, reset]);

  const [file, setFile] = useState(null);

  useEffect(() => {
    if (open) setFile(null);
  }, [open, selectedRow]);

  const onSubmit = async (form) => {
    if (mode === "add" && !file) {
      setFileError("File is required");
      return;
    }
    setFileError("");

    try {
      const formData = new FormData();
      formData.append("title", form.title);
      formData.append("is_in_use", form.is_in_use);
      formData.append("applies_to_all", form.applies_to_all);
      if (file) formData.append("file", file);
      if (!form.applies_to_all) {
        form.checklist_ids.forEach((id) =>
          formData.append("checklist_ids[]", id),
        );
      }

      if (mode === "edit") {
        formData.append("_method", "PATCH");
        await updateGuideline({ id: selectedId, body: formData }).unwrap();
        window.__snackbar__?.enqueueSnackbar(
          "Guideline updated successfully.",
          {
            variant: "success",
          },
        );
      } else {
        await createGuideline(formData).unwrap();
        window.__snackbar__?.enqueueSnackbar(
          "Guideline created successfully.",
          {
            variant: "success",
          },
        );
      }
      onClose();
    } catch (err) {
      console.error("Save failed:", err);
      // apiErrorMiddleware shows the title; add the detail only when both exist
      const { title, detail } = err?.data?.errors?.[0] ?? {};
      if (title && detail) {
        window.__snackbar__?.enqueueSnackbar(detail, { variant: "error" });
      }
    }
  };

  const headerIcon = {
    add: <DescriptionIcon className="app-modal__header-icon" />,
    view: <RemoveRedEyeIcon className="app-modal__header-icon" />,
    edit: <EditIcon className="app-modal__header-icon" />,
  };
  const headerTitle = {
    add: "Add Guideline",
    view: "View Guideline",
    edit: "Edit Guideline",
  };
  const isView = mode === "view";

  return (
    <>
      <>
      <AppModal
        open={open}
        onClose={onClose}
        icon={headerIcon[mode]}
        title={headerTitle[mode]}
        maxWidth="xs">
          {isView ? (
            <>
              <div className="app-modal__group">
                <p className="app-modal__group-label">Guideline Details</p>
                <div className="app-modal__stack">
                  <ViewField label="Title" value={rowData?.title} />
                  <div className="app-modal__field">
                    <div className="app-modal__input-wrap app-modal__input-wrap--disabled">
                      <label className="app-modal__label">File</label>
                      {rowData?.file_url ? (
                        <button
                          type="button"
                          onClick={() => setFileDialogOpen(true)}
                          className="gm__file-link">
                          <AttachFileIcon fontSize="small" />
                          {rowData?.filename ?? "View File"}
                        </button>
                      ) : (
                        <input type="text" value="—" disabled readOnly />
                      )}
                    </div>
                  </div>
                  <ViewFieldWrap
                    label="Applies To"
                    value={
                      rowData?.applies_to_all
                        ? "All Checklists"
                        : (rowData?.checklists?.map((c) => c.name).join(", ") ??
                          "—")
                    }
                  />
                  <ViewField
                    label="In Use"
                    value={rowData?.is_in_use ? "Yes" : "No"}
                  />
                </div>
              </div>

              <div className="app-modal__footer">
                <UniversalButton
                  label="Edit"
                  icon={<EditIcon />}
                  onClick={() => setMode("edit")}
                  modalVariant={true}
                />
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} noValidate>
              <div className="app-modal__group">
                <p className="app-modal__group-label">Guideline Details</p>
                <div className="app-modal__stack">
                  <div className="app-modal__field">
                    <Controller
                      name="title"
                      control={control}
                      render={({ field }) => (
                        <div
                          className={`app-modal__input-wrap${errors.title ? " app-modal__input-wrap--error" : ""}`}>
                          <label className="app-modal__label">
                            Title <span className="app-modal__required">*</span>
                          </label>
                          <input type="text" {...field} autoComplete="off" />
                        </div>
                      )}
                    />
                    {errors.title && (
                      <p className="app-modal__error">
                        <ReportProblemIcon />
                        {errors.title?.message}
                      </p>
                    )}
                  </div>

                  {!appliesToAll && (
                    <Controller
                      name="checklist_ids"
                      control={control}
                      render={({ field }) => (
                        <ChecklistMultiSelect
                          options={checklistOptions}
                          value={field.value}
                          onChange={field.onChange}
                          error={errors.checklist_ids?.message}
                          isLoading={isChecklistsLoading}
                        />
                      )}
                    />
                  )}

                  <div className="app-modal__field">
                    <div
                      className={`app-modal__input-wrap gm__input-wrap--file${fileError ? " app-modal__input-wrap--error" : ""}`}>
                      <label className="app-modal__label">
                        File{" "}
                        {mode === "add" && (
                          <span className="app-modal__required">*</span>
                        )}
                      </label>
                      <input
                        type="file"
                        onChange={(e) => {
                          setFile(e.target.files?.[0] ?? null);
                          setFileError("");
                        }}
                      />
                    </div>
                    {fileError && (
                      <p className="app-modal__error">
                        <ReportProblemIcon />
                        {fileError}
                      </p>
                    )}
                    {!file && rowData?.file_url && (
                      <button
                        type="button"
                        onClick={() => setFileDialogOpen(true)}
                        className="gm__file-current">
                        <AttachFileIcon fontSize="small" />
                        {rowData?.filename ?? "Current file"}
                      </button>
                    )}
                  </div>

                  <div className="gm__switch-row">
                    <Controller
                      name="applies_to_all"
                      control={control}
                      render={({ field }) => (
                        <FormControlLabel
                          control={
                            <Switch
                              className="gm__switch"
                              checked={field.value}
                              onChange={(e) => field.onChange(e.target.checked)}
                            />
                          }
                          label="Applies to all checklists"
                          className="gm__switch-label"
                        />
                      )}
                    />
                    <Controller
                      name="is_in_use"
                      control={control}
                      render={({ field }) => (
                        <FormControlLabel
                          control={
                            <Switch
                              className="gm__switch"
                              checked={field.value}
                              onChange={(e) => field.onChange(e.target.checked)}
                            />
                          }
                          label="In use"
                          className="gm__switch-label"
                        />
                      )}
                    />
                  </div>
                </div>
              </div>

              <div className="app-modal__footer">
                {selectedId && (
                  <UniversalButton
                    label="Back"
                    onClick={() => setMode("view")}
                    modalVariant={true}
                  />
                )}
                <ConfirmButton
                  label={
                    isLoading
                      ? "Saving..."
                      : mode === "edit"
                        ? "Update"
                        : "Save"
                  }
                  onClick={handleSubmit(onSubmit)}
                  disabled={isLoading}
                />
              </div>
            </form>
          )}
        </AppModal>
      </>

      <GuidelineFileDialog
        open={fileDialogOpen}
        onClose={() => setFileDialogOpen(false)}
        fileUrl={rowData?.file_url}
        filename={rowData?.filename}
      />
    </>
  );
};

export default GuidelinesModal;
