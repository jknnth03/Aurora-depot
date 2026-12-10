import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import GradeIcon from "@mui/icons-material/Grade";
import EditIcon from "@mui/icons-material/Edit";
import RemoveRedEyeIcon from "@mui/icons-material/RemoveRedEye";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import {
  SaveButton,
  EditButton,
  BackModalButton,
} from "../../reusable-components/universal-buttons/UniversalButtons";
import {
  useGetScoreGradingQuery,
  useGetScoreGradingsQuery,
  useCreateScoreGradingMutation,
  useUpdateScoreGradingMutation,
} from "../../features/api/score-grading/scoreGradingApi";
import ConfirmDialog from "../../reusable-components/confirm-dialog/ConfirmDialog";
import AppModal from "../../reusable-components/app-modal/AppModal";
import "./ScoreGradingModal.scss";

const toNum = (v) => (v === "" || v == null ? null : Number(v));

// prev / next are the layers just below and above this one, so the
// percentage has to stay between them (e.g. Layer 1 must be below Layer 2).
const buildSchema = ({ prev, next, allowDecimals }) =>
  yup.object({
    percentage: yup
      .number()
      .typeError("Percentage is required.")
      .min(0, "Percentage must be at least 0.")
      .max(100, "Percentage must not exceed 100.")
      .required("Percentage is required.")
      .test(
        "whole-number",
        'Whole numbers only. Tick "Allow decimals" to use decimals.',
        (value) => allowDecimals || value == null || Number.isInteger(value),
      )
      .test(
        "two-decimals",
        "Percentage can have at most 2 decimal places.",
        (value) => value == null || /^\d+(\.\d{1,2})?$/.test(String(value)),
      )
      .test("layer-range", "", function (value) {
        if (value == null) return true;
        if (prev && value <= prev.percentage) {
          return this.createError({
            message: `Percentage must be higher than ${prev.percentage}% (Layer ${prev.layer}).`,
          });
        }
        if (next && value >= next.percentage) {
          return this.createError({
            message: `Percentage must be lower than ${next.percentage}% (Layer ${next.layer}).`,
          });
        }
        return true;
      }),
    layer: yup
      .number()
      .typeError("Layer is required.")
      .required("Layer is required."),
    description: yup.string().nullable(),
  });

const clampPercentageInput = (e) => {
  const raw = e.target.value;
  if (raw === "" || raw === "-") return;
  const num = Number(raw);
  if (Number.isNaN(num)) return;
  if (num < 0) {
    e.target.value = "0";
  } else if (num > 100) {
    e.target.value = "100";
  }
};

const SkeletonLoader = () => (
  <div className="sgm__skeleton-wrap">
    <div className="sgm__skeleton-group">
      <span className="ut__skeleton sgm__skeleton-label" />
      <span className="ut__skeleton sgm__skeleton-field" />
    </div>
    <div className="sgm__skeleton-group">
      <span className="ut__skeleton sgm__skeleton-label" />
      <span className="ut__skeleton sgm__skeleton-field" />
    </div>
    <div className="sgm__skeleton-group">
      <span className="ut__skeleton sgm__skeleton-label" />
      <span className="ut__skeleton sgm__skeleton-field sgm__skeleton-field--tall" />
    </div>
    <div className="sgm__skeleton-footer">
      <span className="ut__skeleton sgm__skeleton-btn" />
    </div>
  </div>
);

const ScoreGradingModal = ({ open, onClose, selectedId = null }) => {
  const [mode, setMode] = useState("add");
  const [selectedRow, setSelectedRow] = useState(null);

  const [createScoreGrading, { isLoading: isCreating }] =
    useCreateScoreGradingMutation();
  const [updateScoreGrading, { isLoading: isUpdating }] =
    useUpdateScoreGradingMutation();
  const isLoading = isCreating || isUpdating;

  const { data: scoreGradingData, isFetching: scoreGradingLoading } =
    useGetScoreGradingQuery(selectedId, {
      skip: !selectedId || !open,
    });

  // Full list (not the table's page/search) so every layer is compared
  const { data: allGradingsData } = useGetScoreGradingsQuery(
    { page: 1, per_page: 100 },
    { skip: !open },
  );

  const [allowDecimals, setAllowDecimals] = useState(false);

  // The resolver reads the latest range from this ref on every validation
  const rangeRef = useRef({ prev: null, next: null, allowDecimals: false });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    trigger,
    formState: { errors, isSubmitted },
  } = useForm({
    resolver: (values, context, options) =>
      yupResolver(buildSchema(rangeRef.current))(values, context, options),
    defaultValues: {
      percentage: "",
      layer: "",
      description: "",
    },
  });

  const layerValue = toNum(watch("layer"));

  const { prev, next } = useMemo(() => {
    if (layerValue == null || Number.isNaN(layerValue)) {
      return { prev: null, next: null };
    }
    const rows = (allGradingsData?.data?.data ?? [])
      .filter((row) => row.id !== selectedId)
      .map((row) => ({
        layer: Number(row.layer),
        percentage: Number(row.percentage),
      }));
    const below = rows
      .filter((row) => row.layer < layerValue)
      .sort((a, b) => b.layer - a.layer);
    const above = rows
      .filter((row) => row.layer > layerValue)
      .sort((a, b) => a.layer - b.layer);
    return { prev: below[0] ?? null, next: above[0] ?? null };
  }, [allGradingsData, selectedId, layerValue]);

  rangeRef.current = { prev, next, allowDecimals };

  const rangeHint =
    prev && next
      ? `Allowed: higher than ${prev.percentage}% and lower than ${next.percentage}%`
      : prev
        ? `Allowed: higher than ${prev.percentage}% up to 100%`
        : next
          ? `Allowed: 0% up to lower than ${next.percentage}%`
          : null;

  const handleAllowDecimals = (e) => {
    setAllowDecimals(e.target.checked);
    rangeRef.current = { ...rangeRef.current, allowDecimals: e.target.checked };
    if (isSubmitted) trigger("percentage");
  };

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingFormData, setPendingFormData] = useState(null);

  useEffect(() => {
    if (!open) return;
    if (!selectedId) {
      setMode("add");
      setSelectedRow(null);
      setAllowDecimals(false);
      reset({ percentage: "", layer: "", description: "" });
    } else {
      setMode("view");
    }
  }, [open, selectedId, reset]);

  useEffect(() => {
    if (open && selectedId && scoreGradingData) {
      const data = scoreGradingData?.data ?? null;
      setSelectedRow(data);
      // Start ticked if the saved value already has decimals (e.g. 59.50)
      setAllowDecimals(
        data?.percentage != null && !Number.isInteger(Number(data.percentage)),
      );
      reset({
        percentage: data?.percentage ?? "",
        layer: data?.layer ?? "",
        description: data?.description ?? "",
      });
    }
  }, [open, selectedId, scoreGradingData, reset]);

  const onValidSubmit = (form) => {
    setPendingFormData(form);
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = async () => {
    if (!pendingFormData) return;
    try {
      if (mode === "edit") {
        await updateScoreGrading({
          id: selectedId,
          ...pendingFormData,
        }).unwrap();
        window.__snackbar__?.enqueueSnackbar(
          "Score grading updated successfully.",
          { variant: "success" },
        );
      } else {
        await createScoreGrading(pendingFormData).unwrap();
        window.__snackbar__?.enqueueSnackbar(
          "Score grading created successfully.",
          { variant: "success" },
        );
      }
      setConfirmOpen(false);
      setPendingFormData(null);
      onClose();
    } catch (err) {
      console.error("Save failed:", err);
    }
  };

  const handleCancelConfirm = () => {
    if (isLoading) return;
    setConfirmOpen(false);
    setPendingFormData(null);
  };

  const headerIcon = {
    add: <GradeIcon className="app-modal__header-icon" />,
    view: <RemoveRedEyeIcon className="app-modal__header-icon" />,
    edit: <EditIcon className="app-modal__header-icon" />,
  };

  const headerTitle = {
    add: "Add Score Grading",
    view: "View Score Grading",
    edit: "Edit Score Grading",
  };

  const isView = mode === "view";
  const isEdit = mode === "edit";

  return (
    <>
    <AppModal
      open={open}
      onClose={onClose}
      icon={headerIcon[mode]}
      title={headerTitle[mode]}
      maxWidth="sm">
        {scoreGradingLoading ? (
          <SkeletonLoader />
        ) : isView ? (
          <>
            <div className="app-modal__group">
              <p className="app-modal__group-label">Score Grading Details</p>
              <div className="app-modal__field">
                <div className="app-modal__input-wrap app-modal__input-wrap--disabled">
                  <label className="app-modal__label">Percentage</label>
                  <input
                    type="text"
                    value={
                      selectedRow?.percentage != null
                        ? `${selectedRow.percentage}%`
                        : ""
                    }
                    disabled
                    readOnly
                  />
                </div>
              </div>
              <div className="app-modal__field" style={{ marginTop: 12 }}>
                <div className="app-modal__input-wrap app-modal__input-wrap--disabled">
                  <label className="app-modal__label">Layer</label>
                  <input
                    type="text"
                    value={selectedRow?.layer ?? ""}
                    disabled
                    readOnly
                  />
                </div>
              </div>
              <div className="app-modal__field" style={{ marginTop: 12 }}>
                <div className="app-modal__input-wrap app-modal__input-wrap--disabled">
                  <label className="app-modal__label">Description</label>
                  <input
                    type="text"
                    value={selectedRow?.description ?? "-"}
                    disabled
                    readOnly
                  />
                </div>
              </div>
            </div>

            <div className="app-modal__footer">
              <EditButton onClick={() => setMode("edit")} />
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit(onValidSubmit)} noValidate>
            <div className="app-modal__group">
              <p className="app-modal__group-label">Score Grading Details</p>
              <div className="app-modal__field">
                <div
                  className={`app-modal__input-wrap${errors.percentage ? " app-modal__input-wrap--error" : ""}`}>
                  <label className="app-modal__label">
                    Percentage
                    <span className="app-modal__required">*</span>
                  </label>
                  <input
                    type="number"
                    step={allowDecimals ? "0.01" : "1"}
                    min="0"
                    max="100"
                    {...register("percentage", {
                      onChange: clampPercentageInput,
                    })}
                    onInput={clampPercentageInput}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData("text");
                      const num = Number(pasted);
                      if (
                        Number.isNaN(num) ||
                        num < 0 ||
                        num > 100 ||
                        (!allowDecimals && !Number.isInteger(num))
                      ) {
                        e.preventDefault();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (
                        e.key === "-" ||
                        e.key === "e" ||
                        e.key === "+" ||
                        (!allowDecimals && (e.key === "." || e.key === ","))
                      ) {
                        e.preventDefault();
                      }
                    }}
                    autoComplete="off"
                  />
                </div>
                {errors.percentage ? (
                  <p className="app-modal__error">
                    <ReportProblemIcon />
                    {errors.percentage?.message}
                  </p>
                ) : (
                  rangeHint && <p className="sgm__hint">{rangeHint}</p>
                )}
                <FormControlLabel
                  className="sgm__checkbox-row"
                  control={
                    <Checkbox
                      size="small"
                      checked={allowDecimals}
                      onChange={handleAllowDecimals}
                    />
                  }
                  label="Allow decimals"
                />
              </div>

              <div className="app-modal__field" style={{ marginTop: 12 }}>
                <div
                  className={`app-modal__input-wrap${errors.layer ? " app-modal__input-wrap--error" : ""}${isEdit ? " app-modal__input-wrap--disabled" : ""}`}>
                  <label className="app-modal__label">
                    Layer
                    <span className="app-modal__required">*</span>
                  </label>
                  <input
                    type="number"
                    {...register("layer")}
                    disabled={isEdit}
                    readOnly={isEdit}
                    autoComplete="off"
                  />
                </div>
                {errors.layer && !isEdit && (
                  <p className="app-modal__error">
                    <ReportProblemIcon />
                    {errors.layer?.message}
                  </p>
                )}
              </div>

              <div className="app-modal__field" style={{ marginTop: 12 }}>
                <div
                  className={`app-modal__input-wrap${errors.description ? " app-modal__input-wrap--error" : ""}`}>
                  <label className="app-modal__label">Description</label>
                  <input
                    type="text"
                    {...register("description")}
                    autoComplete="off"
                  />
                </div>
                {errors.description && (
                  <p className="app-modal__error">
                    <ReportProblemIcon />
                    {errors.description?.message}
                  </p>
                )}
              </div>
            </div>

            <div className="app-modal__footer">
              {selectedId && (
                <BackModalButton onClick={() => setMode("view")} />
              )}
              <SaveButton
                label={
                  isLoading
                    ? "Saving..."
                    : mode === "edit"
                      ? "Save Changes"
                      : "Add Score Grading"
                }
                onClick={handleSubmit(onValidSubmit)}
                disabled={isLoading}
              />
            </div>
          </form>
        )}
      </AppModal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={handleCancelConfirm}
        onConfirm={handleConfirmSubmit}
        isLoading={isLoading}
        title={mode === "edit" ? "Update Score Grading" : "Add Score Grading"}
        message={
          mode === "edit"
            ? `Are you sure you want to update this score grading entry (Layer ${pendingFormData?.layer})?`
            : `Are you sure you want to add this score grading entry (Layer ${pendingFormData?.layer})?`
        }
        confirmLabel={mode === "edit" ? "Update" : "Add"}
        confirmVariant="success"
      />
    </>
  );
};

export default ScoreGradingModal;
